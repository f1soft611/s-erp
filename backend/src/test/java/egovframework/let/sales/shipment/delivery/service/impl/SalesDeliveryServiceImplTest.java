package egovframework.let.sales.shipment.delivery.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collections;
import java.util.Map;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.LongStream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.http.HttpStatus;
import org.springframework.aop.framework.ProxyFactory;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.AnnotationTransactionAttributeSource;
import org.springframework.transaction.interceptor.TransactionInterceptor;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.web.server.ResponseStatusException;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;

import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailRequestVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryRequestVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliverySourceOrderHeaderVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliverySourceOrderSearchVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliverySourceOrderVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStatusSearchVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryVO;
import egovframework.let.sales.shipment.delivery.domain.repository.SalesDeliveryDAO;
import egovframework.let.sales.shipment.deliveryplan.service.SalesDeliveryPlanService;
import egovframework.let.sales.shipment.statement.service.impl.SalesStatementServiceImpl;
import egovframework.let.sales.shipment.statement.domain.repository.SalesStatementDAO;
import egovframework.let.sales.shipment.delivery.service.SalesDeliveryService;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.policies.service.SystemPolicyService;
import egovframework.com.cmm.DecimalColumnContract;

class SalesDeliveryServiceImplTest {
    @Mock
    private SalesDeliveryDAO dao;
    @Mock
    private IdSequenceService sequenceService;
    @Mock
    private SalesDeliveryPlanService planService;
    @Mock
    private SystemPolicyService systemPolicyService;
    @Mock
    private SalesStatementServiceImpl statementService;
    @Mock
    private SystemChangeHistoryService history;
    @Mock
    private SalesDeliveryStockRecorder recorder;
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 10);
    private SalesDeliveryServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        MockitoAnnotations.openMocks(this);
        service = new SalesDeliveryServiceImpl(dao, sequenceService, planService, systemPolicyService,
                statementService, history,
                org.mockito.Mockito.mock(egovframework.let.sales.order.status.service.SalesLineStatusService.class),
                new SalesDeliveryStockCoordinator(dao, recorder)) {
            @Override
            LocalDate today() {
                return TODAY;
            }
        };
        when(recorder.hasEnough(any(), any(), any(), any(), any())).thenReturn(true);
        Map<String, Object> legacy = new java.util.HashMap<>();
        legacy.put("places", 2);
        when(systemPolicyService.getGridDecimals(71L)).thenReturn(Collections.singletonMap("SALES", legacy));
        when(planService.getOverDeliveryPolicy(71L)).thenReturn("BLOCK");
        when(dao.existsActiveCustomer(anyMap())).thenReturn(true);
        when(dao.existsActiveMaterial(anyMap())).thenReturn(true);
        when(dao.existsActiveWarehouse(anyMap())).thenReturn(true);
        when(dao.insertDeliveryHeader(anyMap())).thenReturn(501L);
        when(dao.insertDeliveryDetail(anyMap())).thenReturn(601L, 602L);
        when(dao.adjustShippedQty(anyMap())).thenReturn(1);
        when(dao.adjustPlanDeliveredQty(anyMap())).thenReturn(1);
        when(sequenceService.nextValue("SALES_DELIVERY_NO", "71", "20261104"))
                .thenReturn(1L);
    }

    @Test
    void createRecordsTheSavedDeliverySnapshot() throws Exception {
        SalesDeliveryVO reloaded = new SalesDeliveryVO();
        reloaded.setSalesDeliveryId(501L);
        reloaded.setDeliveryNo("SD-20261104-0001");
        reloaded.setCreatedBy("user01");
        when(dao.selectDelivery(anyMap())).thenReturn(reloaded);
        when(dao.selectDeliveryDetails(anyMap())).thenReturn(Collections.<SalesDeliveryDetailVO>emptyList());

        SalesDeliveryVO saved = service.createDelivery(71L, "user01", directPayload());

        @SuppressWarnings("unchecked")
        ArgumentCaptor<java.util.concurrent.Callable<Object>> after =
                ArgumentCaptor.forClass(java.util.concurrent.Callable.class);
        verify(history).recordCreateWithSnapshot(
                org.mockito.ArgumentMatchers.eq(ChangeDoc.SALES_DELIVERY),
                org.mockito.ArgumentMatchers.eq(71L),
                org.mockito.ArgumentMatchers.eq("user01"),
                org.mockito.ArgumentMatchers.eq(501L),
                org.mockito.ArgumentMatchers.eq(saved.getDeliveryNo()),
                after.capture());
        assertThat(after.getValue().call()).isSameAs(reloaded);
    }

    @Test
    @EnabledIfEnvironmentVariable(named = "SALES_DECIMAL_COLUMN_FIXTURE", matches = "true")
    void calculatesDeliveryWithSharedColumnFixture() throws Exception {
        Map<String, Object> rule = new java.util.HashMap<>();
        rule.put("places", 3);
        rule.put("rounding", "DOWN");
        when(systemPolicyService.getGridDecimals(71L)).thenReturn(Collections.singletonMap("SALES", rule));
        SalesDeliveryRequestVO payload = directPayload();
        payload.setDecimalColumns(DecimalColumnContract.forDocument("sales.delivery"));
        payload.getDetails().get(0).setDeliveryQty(new BigDecimal("1"));
        payload.getDetails().get(0).setUnitPrice(new BigDecimal("1.235"));
        payload.getDetails().get(0).setVatAmt(new BigDecimal("0.1"));
        SalesDeliveryVO reloaded = new SalesDeliveryVO();
        reloaded.setCreatedBy("user01");
        when(dao.selectDelivery(anyMap())).thenReturn(reloaded);
        when(dao.selectDeliveryDetails(anyMap())).thenReturn(Collections.emptyList());
        service.createDelivery(71L, "user01", payload);
        verify(dao).insertDeliveryHeader(argThat(params ->
                new BigDecimal("1.3").compareTo((BigDecimal) params.get("totalAmt")) == 0));
        verify(dao).insertDeliveryDetail(argThat(params ->
                new BigDecimal("1.24").compareTo((BigDecimal) params.get("supplyAmt")) == 0
                && new BigDecimal("0.1").compareTo((BigDecimal) params.get("vatAmt")) == 0
                && new BigDecimal("1.340").compareTo((BigDecimal) params.get("totalAmt")) == 0));
    }

    @Test
    void rejectsStaleDecimalPolicyBeforePersisting() throws Exception {
        when(dao.selectDelivery(anyMap())).thenReturn(new SalesDeliveryVO());
        when(dao.selectDeliveryDetails(anyMap())).thenReturn(Collections.emptyList());
        ObjectMapper mapper = new ObjectMapper().findAndRegisterModules()
                .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
        ObjectNode json = mapper.valueToTree(directPayload());
        json.set("decimalPolicy", mapper.readTree("{\"places\":3,\"rounding\":\"DOWN\"}"));
        SalesDeliveryRequestVO payload = mapper.treeToValue(json, SalesDeliveryRequestVO.class);
        assertThatThrownBy(() -> service.createDelivery(71L, "user01", payload))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatus()).isEqualTo(HttpStatus.CONFLICT);
        verify(dao, never()).insertDeliveryHeader(anyMap());
    }

    @Test
    void rejectsMismatchedColumnContract() throws Exception {
        when(dao.selectDelivery(anyMap())).thenReturn(new SalesDeliveryVO());
        when(dao.selectDeliveryDetails(anyMap())).thenReturn(Collections.emptyList());
        ObjectMapper mapper = new ObjectMapper().findAndRegisterModules()
                .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
        ObjectNode json = mapper.valueToTree(directPayload());
        json.set("decimalColumns", mapper.readTree("{\"unitPrice\":{\"type\":\"decimal\",\"places\":6}}"));
        SalesDeliveryRequestVO payload = mapper.treeToValue(json, SalesDeliveryRequestVO.class);
        assertThatThrownBy(() -> service.createDelivery(71L, "user01", payload))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatus()).isEqualTo(HttpStatus.CONFLICT);
        verify(dao, never()).insertDeliveryHeader(anyMap());
    }

    @Test
    void savesDeliveryUsingTypedDecimalPolicy() throws Exception {
        Map<String, Object> qty = new java.util.HashMap<>();
        qty.put("places", 3);
        Map<String, Object> amount = new java.util.HashMap<>();
        amount.put("places", 3);
        amount.put("rounding", "DOWN");
        Map<String, Object> typed = new java.util.HashMap<>();
        typed.put("number", qty);
        typed.put("decimal", amount);
        typed.put("currency", amount);
        when(systemPolicyService.getGridDecimals(71L)).thenReturn(Collections.singletonMap("SALES", typed));
        SalesDeliveryRequestVO payload = directPayload();
        payload.getDetails().get(0).setDeliveryQty(new BigDecimal("1.234"));
        payload.getDetails().get(0).setUnitPrice(new BigDecimal("1.235"));
        payload.getDetails().get(0).setVatAmt(null);
        SalesDeliveryVO reloaded = new SalesDeliveryVO();
        reloaded.setCreatedBy("user01");
        when(dao.selectDelivery(anyMap())).thenReturn(reloaded);
        when(dao.selectDeliveryDetails(anyMap())).thenReturn(Collections.emptyList());

        service.createDelivery(71L, "user01", payload);

        verify(dao).insertDeliveryDetail(argThat(params ->
                new BigDecimal("1.523").compareTo((BigDecimal) params.get("supplyAmt")) == 0
                && new BigDecimal("0.152").compareTo((BigDecimal) params.get("vatAmt")) == 0
                && new BigDecimal("1.675").compareTo((BigDecimal) params.get("totalAmt")) == 0));
    }

    @Test
    void issuesStatementInSameFlowOnlyWhenPolicyIsAuto() throws Exception {
        SalesDeliveryVO reloaded = new SalesDeliveryVO();
        reloaded.setCreatedBy("user01");
        when(dao.selectDelivery(anyMap())).thenReturn(reloaded);
        when(dao.selectDeliveryDetails(anyMap())).thenReturn(Collections.emptyList());

        when(systemPolicyService.getStatementIssueMode(71L)).thenReturn("AUTO");
        service.createDelivery(71L, "user01", directPayload());

        verify(statementService).createAutoIssued(org.mockito.ArgumentMatchers.eq(71L),
                org.mockito.ArgumentMatchers.eq("user01"), org.mockito.ArgumentMatchers.eq(501L),
                org.mockito.ArgumentMatchers.anyString(), org.mockito.ArgumentMatchers.anyString());
    }

    @Test
    void doesNotIssueStatementWhenPolicyIsManual() throws Exception {
        SalesDeliveryVO reloaded = new SalesDeliveryVO();
        reloaded.setCreatedBy("user01");
        when(dao.selectDelivery(anyMap())).thenReturn(reloaded);
        when(dao.selectDeliveryDetails(anyMap())).thenReturn(Collections.emptyList());
        when(systemPolicyService.getStatementIssueMode(71L)).thenReturn("MANUAL");

        service.createDelivery(71L, "user01", directPayload());

        verify(statementService, never()).createAutoIssued(any(), any(), any(), any(), any());
        verify(statementService, never()).create(any(), any(), any(), any(), any());
    }

    @Test
    void rollsBackAutoDeliveryWhenStatementExceedsDetailLimit() throws Exception {
        SalesStatementDAO statementDao = org.mockito.Mockito.mock(SalesStatementDAO.class);
        List<Long> ids = LongStream.rangeClosed(1, 101).boxed().collect(Collectors.toList());
        when(statementDao.lockDelivery(anyMap())).thenReturn(501L);
        when(statementDao.selectAvailableDetailIdsByDelivery(anyMap())).thenReturn(ids);
        when(systemPolicyService.getStatementIssueMode(71L)).thenReturn("AUTO");
        SalesStatementServiceImpl realStatements = new SalesStatementServiceImpl(
                statementDao, sequenceService, systemPolicyService, history,
                org.mockito.Mockito.mock(egovframework.let.sales.order.status.service.SalesLineStatusService.class));
        SalesDeliveryServiceImpl target = new SalesDeliveryServiceImpl(dao, sequenceService, planService,
                systemPolicyService, realStatements, history,
                org.mockito.Mockito.mock(egovframework.let.sales.order.status.service.SalesLineStatusService.class),
                new SalesDeliveryStockCoordinator(dao, recorder));
        PlatformTransactionManager transactions = org.mockito.Mockito.mock(PlatformTransactionManager.class);
        SimpleTransactionStatus status = new SimpleTransactionStatus();
        when(transactions.getTransaction(org.mockito.ArgumentMatchers.any())).thenReturn(status);
        ProxyFactory proxy = new ProxyFactory(target);
        proxy.addAdvice(new TransactionInterceptor(transactions, new AnnotationTransactionAttributeSource()));
        SalesDeliveryService transactional = (SalesDeliveryService) proxy.getProxy();

        assertThatThrownBy(() -> transactional.createDelivery(71L, "user01", directPayload()))
                .isInstanceOfSatisfying(ResponseStatusException.class, error -> {
                    assertThat(error.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(error.getReason()).contains("100건", "저장되지 않습니다");
                });
        verify(transactions).rollback(status);
        verify(transactions, never()).commit(status);
        verify(dao).insertDeliveryHeader(anyMap());
        verify(statementDao, never()).insertHeader(anyMap());
    }

    @Test
    void createsDirectDeliveryAndCalculatesAmountsAndNumberOnServer() throws Exception {
        SalesDeliveryRequestVO payload = directPayload();
        payload.getDetails().get(0).setDeliveryQty(new BigDecimal("1.25"));
        payload.getDetails().get(0).setUnitPrice(new BigDecimal("1.11"));
        payload.getDetails().get(0).setVatAmt(null);
        SalesDeliveryVO reloaded = new SalesDeliveryVO();
        reloaded.setCreatedBy("user01");
        reloaded.setDeliveryNo("SD-20261104-0001");
        reloaded.setTotalAmt(new BigDecimal("1.53"));
        when(dao.selectDelivery(anyMap())).thenReturn(reloaded);
        when(dao.selectDeliveryDetails(anyMap())).thenReturn(Collections.emptyList());

        SalesDeliveryVO saved = service.createDelivery(71L, "user01", payload);

        assertThat(saved.getTotalAmt()).isEqualByComparingTo("1.53");
        ArgumentCaptor<Map<String, Object>> header = ArgumentCaptor.forClass(Map.class);
        verify(dao).insertDeliveryHeader(header.capture());
        assertThat(header.getValue()).containsEntry("tenantId", 71L)
                .containsEntry("createdBy", "user01")
                .containsEntry("deliveryNo", "SD-20261104-0001")
                .containsEntry("deliveryType", "DIRECT")
                .containsEntry("salesOrderId", null)
                .containsEntry("totalAmt", new BigDecimal("1.53"));
        ArgumentCaptor<Map<String, Object>> detail = ArgumentCaptor.forClass(Map.class);
        verify(dao).insertDeliveryDetail(detail.capture());
        assertThat(detail.getValue()).containsEntry("deliveryType", "DIRECT")
                .containsEntry("salesOrderId", null)
                .containsEntry("salesOrderDetailId", null)
                .containsEntry("salesDeliveryPlanDetailId", null)
                .containsEntry("deliveryQty", new BigDecimal("1.25"))
                .containsEntry("supplyAmt", new BigDecimal("1.39"))
                .containsEntry("vatAmt", new BigDecimal("0.14"))
                .containsEntry("totalAmt", new BigDecimal("1.53"));
        verify(dao, never()).adjustShippedQty(anyMap());
    }

    @Test
    void linkedDeliveryLocksOrderBeforeReadingDetailsAndAllowsPartialRemainder() throws Exception {
        SalesDeliveryRequestVO payload = orderPayload("2");
        stubOrderAndLine("10", "4", "1");
        SalesDeliveryVO reloaded = new SalesDeliveryVO();
        reloaded.setCreatedBy("user01");
        when(dao.selectDelivery(anyMap())).thenReturn(reloaded);
        SalesDeliveryDetailVO savedLine = storedDetail("2");
        when(dao.selectDeliveryDetails(anyMap())).thenReturn(Collections.singletonList(savedLine));

        SalesDeliveryVO saved = service.createDelivery(71L, "user01", payload);

        assertThat(saved.getDetails().get(0).getDeliveryQty()).isEqualByComparingTo("2");
        org.mockito.InOrder order = inOrder(dao);
        order.verify(dao).lockSourceOrder(anyMap());
        order.verify(dao).selectSourcePlanDetail(anyMap());
        verify(dao).adjustShippedQty(argThat(params ->
                new BigDecimal("2.00").equals(params.get("deltaQty"))));
        verify(dao).adjustPlanDeliveredQty(argThat(params ->
                new BigDecimal("2.00").equals(params.get("deltaQty"))
                        && Long.valueOf(900L).equals(params.get("salesDeliveryPlanDetailId"))));
    }

    @Test
    void acceptsDeliveryOfExactlyTheRemainingOrderQuantity() throws Exception {
        stubOrderAndLine("10", "4", "1");
        SalesDeliveryVO reloaded = new SalesDeliveryVO();
        reloaded.setCreatedBy("user01");
        when(dao.selectDelivery(anyMap())).thenReturn(reloaded);
        when(dao.selectDeliveryDetails(anyMap()))
                .thenReturn(Collections.singletonList(storedDetail("3")));

        service.createDelivery(71L, "user01", orderPayload("3"));

        verify(dao).insertDeliveryHeader(anyMap());
        verify(dao).adjustShippedQty(argThat(params ->
                new BigDecimal("3.00").equals(params.get("deltaQty"))));
    }

    @Test
    void savesAndAdjustsEachDetailAgainstItsOwnSalesOrder() throws Exception {
        SalesDeliveryRequestVO payload = orderPayload("2");
        SalesDeliveryDetailRequestVO otherDetail = orderDetail("3");
        otherDetail.setSalesOrderId(301L);
        otherDetail.setSalesOrderDetailId(401L);
        otherDetail.setSalesDeliveryPlanDetailId(901L);
        otherDetail.setMaterialId(21L);
        payload.getDetails().get(0).setSalesOrderId(300L);
        payload.setDetails(Arrays.asList(payload.getDetails().get(0), otherDetail));

        SalesDeliverySourceOrderHeaderVO otherOrder = orderSnapshot();
        otherOrder.setSalesOrderId(301L);
        when(dao.lockSourceOrder(anyMap())).thenReturn(orderSnapshot(), otherOrder);
        SalesDeliverySourceOrderVO firstLine = sourceLine("10", "10", "0");
        SalesDeliverySourceOrderVO secondLine = sourceLine("10", "10", "0");
        secondLine.setSalesOrderId(301L);
        secondLine.setSalesOrderDetailId(401L);
        secondLine.setSalesDeliveryPlanDetailId(901L);
        secondLine.setMaterialId(21L);
        when(dao.selectSourcePlanDetail(anyMap())).thenReturn(firstLine, secondLine);
        SalesDeliveryVO reloaded = new SalesDeliveryVO();
        reloaded.setCreatedBy("user01");
        when(dao.selectDelivery(anyMap())).thenReturn(reloaded);
        SalesDeliveryDetailVO firstSaved = storedDetail("2");
        SalesDeliveryDetailVO secondSaved = storedDetail("3");
        secondSaved.setSalesOrderId(301L);
        secondSaved.setSalesOrderDetailId(401L);
        secondSaved.setSalesDeliveryPlanDetailId(901L);
        secondSaved.setMaterialId(21L);
        when(dao.selectDeliveryDetails(anyMap())).thenReturn(Arrays.asList(firstSaved, secondSaved));

        service.createDelivery(71L, "user01", payload);

        ArgumentCaptor<Map<String, Object>> savedDetails = ArgumentCaptor.forClass(Map.class);
        verify(dao, org.mockito.Mockito.times(2)).insertDeliveryDetail(savedDetails.capture());
        assertThat(savedDetails.getAllValues().get(0)).containsEntry("salesOrderId", 300L)
                .containsEntry("salesOrderDetailId", 400L);
        assertThat(savedDetails.getAllValues().get(1)).containsEntry("salesOrderId", 301L)
                .containsEntry("salesOrderDetailId", 401L);
        verify(dao).adjustShippedQty(argThat(params ->
                Long.valueOf(300L).equals(params.get("salesOrderId"))
                        && Long.valueOf(400L).equals(params.get("salesOrderDetailId"))));
        verify(dao).adjustShippedQty(argThat(params ->
                Long.valueOf(301L).equals(params.get("salesOrderId"))
                        && Long.valueOf(401L).equals(params.get("salesOrderDetailId"))));
        verify(dao).adjustPlanDeliveredQty(argThat(params ->
                Long.valueOf(300L).equals(params.get("salesOrderId"))
                        && Long.valueOf(900L).equals(params.get("salesDeliveryPlanDetailId"))));
        verify(dao).adjustPlanDeliveredQty(argThat(params ->
                Long.valueOf(301L).equals(params.get("salesOrderId"))
                        && Long.valueOf(901L).equals(params.get("salesDeliveryPlanDetailId"))));
    }

    @Test
    void rejectsMultiOrderDeliveryWhenSourceCustomersDiffer() throws Exception {
        SalesDeliveryRequestVO payload = orderPayload("2");
        SalesDeliveryDetailRequestVO otherDetail = orderDetail("3");
        otherDetail.setSalesOrderId(301L);
        otherDetail.setSalesOrderDetailId(401L);
        otherDetail.setSalesDeliveryPlanDetailId(901L);
        payload.getDetails().get(0).setSalesOrderId(300L);
        payload.setDetails(Arrays.asList(payload.getDetails().get(0), otherDetail));
        SalesDeliverySourceOrderHeaderVO otherOrder = orderSnapshot();
        otherOrder.setSalesOrderId(301L);
        otherOrder.setCustomerId(11L);
        when(dao.lockSourceOrder(anyMap())).thenReturn(orderSnapshot(), otherOrder);

        assertStatus(HttpStatus.CONFLICT, () ->
                service.createDelivery(71L, "user01", payload));

        verify(dao, never()).insertDeliveryHeader(anyMap());
    }

    @Test
    void rejectsLinkedOverDeliveryBeforeInsertingDeliveryRows() throws Exception {
        stubOrderAndLine("10", "4", "3");

        assertThatThrownBy(() -> service.createDelivery(71L, "user01", orderPayload("2")))
                .isInstanceOfSatisfying(ResponseStatusException.class, error -> {
                    assertThat(error.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(error.getReason()).contains("초과출하 차단 정책입니다",
                            "샘플품목: 계획수량 1 초과")
                            .doesNotContain("수주 상세");
                });

        verify(dao, never()).insertDeliveryHeader(anyMap());
        verify(dao, never()).adjustShippedQty(anyMap());
    }

    @Test
    void blockExplainsBothOverDeliveryLimits() throws Exception {
        stubOrderAndLine("1000", "1000", "0");

        assertThatThrownBy(() -> service.createDelivery(71L, "user01", orderPayload("10000")))
                .isInstanceOfSatisfying(ResponseStatusException.class, error ->
                        assertThat(error.getReason()).contains(
                                "샘플품목: 계획수량 9,000 초과",
                                "샘플품목: 수주수량 9,000 초과")
                                .doesNotContain("상세", "900", "400"));
        verify(dao, never()).insertDeliveryHeader(anyMap());
    }

    @Test
    void warnRequiresExplicitConfirmationAndReportsBothBaselinesBeforeAnyMutation() throws Exception {
        when(planService.getOverDeliveryPolicy(71L)).thenReturn("WARN");
        stubOrderAndLine("4", "4", "4");

        assertThatThrownBy(() -> service.createDelivery(71L, "user01", orderPayload("2")))
                .isInstanceOfSatisfying(ResponseStatusException.class, error -> {
                    assertThat(error.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(error.getReason()).startsWith("[OVER_DELIVERY_CONFIRM_REQUIRED]")
                            .contains("초과출하를 저장하시겠습니까?",
                                    "샘플품목: 계획수량 4, 저장 후 총 출하수량 6, 초과수량 2",
                                    "샘플품목: 수주수량 4, 저장 후 총 출하수량 6, 초과수량 2")
                            .doesNotContain("상세", "900", "400");
                });
        verifyNoInteractions(sequenceService);
        verify(dao, never()).insertDeliveryHeader(anyMap());
        verify(dao, never()).insertDeliveryDetail(anyMap());
        verify(dao, never()).adjustShippedQty(anyMap());
        verify(dao, never()).adjustPlanDeliveredQty(anyMap());
    }

    @Test
    void confirmedWarnAllowsExhaustedPlanWithoutInflatingBaselines() throws Exception {
        when(planService.getOverDeliveryPolicy(71L)).thenReturn("WARN");
        stubOrderAndLine("4", "4", "5");
        SalesDeliveryRequestVO payload = orderPayload("2");
        payload.setOverDeliveryConfirmed(true);
        when(dao.selectDelivery(anyMap())).thenReturn(storedOrderDelivery("2"));

        service.createDelivery(71L, "user01", payload);

        verify(dao).adjustShippedQty(argThat(p -> new BigDecimal("2.00").equals(p.get("deltaQty"))));
        verify(dao).adjustPlanDeliveredQty(argThat(p -> new BigDecimal("2.00").equals(p.get("deltaQty"))));
        verify(dao).insertDeliveryHeader(anyMap());
    }

    @Test
    void confirmationCannotBypassBlockOrChangedPolicyOnRetry() throws Exception {
        when(planService.getOverDeliveryPolicy(71L)).thenReturn("WARN", "BLOCK");
        stubOrderAndLine("4", "4", "4");
        SalesDeliveryRequestVO payload = orderPayload("1");
        assertStatus(HttpStatus.CONFLICT, () -> service.createDelivery(71L, "user01", payload));
        payload.setOverDeliveryConfirmed(true);

        assertThatThrownBy(() -> service.createDelivery(71L, "user01", payload))
                .isInstanceOfSatisfying(ResponseStatusException.class, error ->
                        assertThat(error.getReason()).doesNotStartWith("[OVER_DELIVERY_CONFIRM_REQUIRED]"));
        verify(dao, never()).insertDeliveryHeader(anyMap());
    }

    @Test
    void sumsSplitPlansAgainstSingleOrderDetailEvenWhenEachPlanFits() throws Exception {
        stubOrderAndLine("10", "10", "0");
        SalesDeliverySourceOrderVO first = sourceLine("10", "10", "0");
        first.setShippedQty(new BigDecimal("2"));
        SalesDeliverySourceOrderVO second = sourceLine("10", "10", "0");
        second.setShippedQty(new BigDecimal("2"));
        second.setSalesDeliveryPlanDetailId(901L);
        when(dao.selectSourcePlanDetail(anyMap())).thenReturn(first, second);
        SalesDeliveryRequestVO payload = orderPayload("5");
        SalesDeliveryDetailRequestVO other = orderDetail("4");
        payload.getDetails().get(0).setDisplayRowNumber(2);
        other.setDisplayRowNumber(1);
        other.setSalesDeliveryPlanDetailId(901L);
        payload.setDetails(Arrays.asList(payload.getDetails().get(0), other));

        assertThatThrownBy(() -> service.createDelivery(71L, "user01", payload))
                .isInstanceOfSatisfying(ResponseStatusException.class, error ->
                        assertThat(error.getReason()).contains(
                                "2행, 1행 샘플품목: 수주수량 1 초과"));
        verify(dao, never()).insertDeliveryHeader(anyMap());
    }

    @Test
    void reportsDisplayedAndHiddenRowsWithoutInternalIds() throws Exception {
        stubOrderAndLine("1000", "1000", "0");
        SalesDeliveryRequestVO payload = orderPayload("2000");
        payload.getDetails().get(0).setDisplayRowNumber(3);

        assertThatThrownBy(() -> service.createDelivery(71L, "user01", payload))
                .isInstanceOfSatisfying(ResponseStatusException.class, error ->
                        assertThat(error.getReason()).contains("3행 샘플품목: 계획수량 1,000 초과")
                                .doesNotContain("상세", "900", "400"));

        payload.getDetails().get(0).setDisplayRowNumber(0);
        assertThatThrownBy(() -> service.createDelivery(71L, "user01", payload))
                .isInstanceOfSatisfying(ResponseStatusException.class, error ->
                        assertThat(error.getReason()).contains("숨겨진 행 샘플품목: 계획수량 1,000 초과"));
    }

    @Test
    void missingDisplayInformationUsesGenericItemAndKeepsDecimalPrecision() throws Exception {
        stubOrderAndLine("1000", "1000", "0");
        SalesDeliverySourceOrderVO line = sourceLine("1000", "1000", "0");
        line.setMaterialName(null);
        line.setMaterialCode(null);
        line.setPlanNo(null);
        line.setPlanDt(null);
        line.setOrderNo(null);
        when(dao.selectSourcePlanDetail(anyMap())).thenReturn(line);

        assertThatThrownBy(() -> service.createDelivery(71L, "user01", orderPayload("1000.25")))
                .isInstanceOfSatisfying(ResponseStatusException.class, error ->
                        assertThat(error.getReason()).contains("출하 품목: 계획수량 0.25 초과")
                                .doesNotContain("null", "900", "400"));
    }

    @Test
    void warnUpdateSubtractsOwnContributionAndDeleteReversesExcess() throws Exception {
        when(planService.getOverDeliveryPolicy(71L)).thenReturn("WARN");
        SalesDeliveryVO stored = storedOrderDelivery("6");
        when(dao.selectDelivery(anyMap())).thenReturn(stored);
        when(dao.lockDeliveryHeader(anyMap())).thenReturn(stored);
        when(dao.selectDeliveryDetails(anyMap())).thenReturn(stored.getDetails());
        stubOrderAndLine("4", "4", "6");
        when(dao.updateDeliveryHeader(anyMap())).thenReturn(1);
        when(dao.softDeleteDeliveryHeader(anyMap())).thenReturn(1);

        service.updateDelivery(71L, "user01", 501L, orderPayload("4"));
        service.deleteDelivery(71L, "user01", 501L);

        verify(dao).adjustShippedQty(argThat(p -> new BigDecimal("-2.00").equals(p.get("deltaQty"))));
        verify(dao).adjustPlanDeliveredQty(argThat(p -> new BigDecimal("-2.00").equals(p.get("deltaQty"))));
        verify(dao).adjustShippedQty(argThat(p -> new BigDecimal("-6.00").equals(p.get("deltaQty"))));
        verify(dao).adjustPlanDeliveredQty(argThat(p -> new BigDecimal("-6.00").equals(p.get("deltaQty"))));
    }

    @Test
    void warnConfirmationStillRejectsInvalidReferenceAndNumericOverflow() throws Exception {
        when(planService.getOverDeliveryPolicy(71L)).thenReturn("WARN");
        stubOrderAndLine("4", "4", "4");
        SalesDeliveryRequestVO payload = orderPayload("10000000000000");
        payload.setOverDeliveryConfirmed(true);
        assertStatus(HttpStatus.BAD_REQUEST, () -> service.createDelivery(71L, "user01", payload));
        payload.getDetails().get(0).setDeliveryQty(BigDecimal.ONE);
        when(dao.selectSourcePlanDetail(anyMap())).thenReturn(null);
        assertStatus(HttpStatus.CONFLICT, () -> service.createDelivery(71L, "user01", payload));
        verify(dao, never()).insertDeliveryHeader(anyMap());
    }

    @Test
    void rejectsDuplicateOrderDetailReferences() throws Exception {
        SalesDeliveryRequestVO payload = orderPayload("1");
        payload.setDetails(Arrays.asList(orderDetail("2"), orderDetail("1")));

        assertStatus(HttpStatus.BAD_REQUEST, () ->
                service.createDelivery(71L, "user01", payload));

        verifyNoInteractions(dao);
    }

    @Test
    void rejectsTamperedMaterialForOrderDetail() throws Exception {
        SalesDeliveryRequestVO payload = orderPayload("1");
        payload.getDetails().get(0).setMaterialId(99L);
        stubOrderAndLine("10", "4", "0");

        assertStatus(HttpStatus.CONFLICT, () ->
                service.createDelivery(71L, "user01", payload));

        verify(dao, never()).insertDeliveryHeader(anyMap());
    }

    @Test
    void updateRestoresOwnShippedQtyBeforeCheckingNewRemainder() throws Exception {
        SalesDeliveryVO observed = storedOrderDelivery("3");
        SalesDeliveryVO before = storedOrderDelivery("3");
        SalesDeliveryVO lockRow = new SalesDeliveryVO();
        lockRow.setSalesDeliveryId(observed.getSalesDeliveryId());
        lockRow.setDeliveryType(observed.getDeliveryType());
        lockRow.setCustomerId(observed.getCustomerId());
        lockRow.setSalesOrderId(observed.getSalesOrderId());
        SalesDeliveryVO after = storedOrderDelivery("4");
        when(dao.selectDelivery(anyMap())).thenReturn(observed, before, after);
        when(dao.lockDeliveryHeader(anyMap())).thenReturn(lockRow);
        when(dao.selectDeliveryDetails(anyMap()))
                .thenReturn(Collections.singletonList(observed.getDetails().get(0)),
                        Collections.singletonList(before.getDetails().get(0)),
                        Collections.singletonList(after.getDetails().get(0)));
        when(dao.lockSourceOrder(anyMap())).thenReturn(orderSnapshot());
        when(dao.selectSourcePlanDetail(anyMap())).thenReturn(sourceLine("4", "4", "3"));
        when(dao.updateDeliveryHeader(anyMap())).thenReturn(1);
        SalesDeliveryRequestVO payload = orderPayload("4");
        SalesDeliveryVO updated = service.updateDelivery(71L, "user01", 501L, payload);

        assertThat(updated.getSalesDeliveryId()).isEqualTo(501L);
        ArgumentCaptor<Object> beforeSnapshot = ArgumentCaptor.forClass(Object.class);
        ArgumentCaptor<Object> afterSnapshot = ArgumentCaptor.forClass(Object.class);
        verify(history).recordUpdate(
                org.mockito.ArgumentMatchers.eq(ChangeDoc.SALES_DELIVERY),
                org.mockito.ArgumentMatchers.eq(71L),
                org.mockito.ArgumentMatchers.eq("user01"),
                org.mockito.ArgumentMatchers.eq(501L),
                org.mockito.ArgumentMatchers.eq(before.getDeliveryNo()),
                beforeSnapshot.capture(),
                afterSnapshot.capture());
        assertThat(((SalesDeliveryVO) beforeSnapshot.getValue()).getDetails())
                .containsExactlyElementsOf(before.getDetails());
        assertThat(((SalesDeliveryVO) beforeSnapshot.getValue()).getDeliveryNo())
                .isEqualTo("SD-20261104-0016");
        assertThat(afterSnapshot.getValue()).isSameAs(updated);
        verify(dao).adjustShippedQty(argThat(params ->
                new BigDecimal("1.00").equals(params.get("deltaQty"))));
        org.mockito.InOrder lockOrder = inOrder(dao);
        lockOrder.verify(dao).lockDeliveryHeader(anyMap());
        lockOrder.verify(dao).selectDelivery(anyMap());
        lockOrder.verify(dao).selectDeliveryDetails(anyMap());
        lockOrder.verify(dao).lockSourceOrder(anyMap());
    }

    @Test
    void rejectsChangingLinkedOrderOnUpdate() throws Exception {
        SalesDeliveryVO stored = storedOrderDelivery("2");
        when(dao.selectDelivery(anyMap())).thenReturn(stored);
        when(dao.lockDeliveryHeader(anyMap())).thenReturn(stored);
        SalesDeliveryRequestVO payload = orderPayload("2");
        payload.setSalesOrderId(301L);

        assertStatus(HttpStatus.CONFLICT, () ->
                service.updateDelivery(71L, "user01", 501L, payload));

        verify(dao, never()).lockSourceOrder(anyMap());
        verify(dao, never()).updateDeliveryHeader(anyMap());
    }

    @Test
    void rejectsNonpositiveDeliveryIdBeforeReadingDocument() {
        assertStatus(HttpStatus.BAD_REQUEST, () ->
                service.getDelivery(71L, "user01", 0L));

        verifyNoInteractions(dao);
    }

    @Test
    void deleteReversesLinkedQuantityAndRepeatedDeleteReturnsNotFound() throws Exception {
        SalesDeliveryVO stored = storedOrderDelivery("2");
        when(dao.selectDelivery(anyMap())).thenReturn(stored);
        when(dao.lockDeliveryHeader(anyMap())).thenReturn(stored, null);
        when(dao.selectDeliveryDetails(anyMap()))
                .thenReturn(Collections.singletonList(stored.getDetails().get(0)));
        when(dao.lockSourceOrder(anyMap())).thenReturn(orderSnapshot());
        when(dao.softDeleteDeliveryHeader(anyMap())).thenReturn(1);

        service.deleteDelivery(71L, "user01", 501L);

        verify(dao).adjustShippedQty(argThat(params ->
                new BigDecimal("-2.00").equals(params.get("deltaQty"))));
        org.mockito.InOrder lockOrder = inOrder(dao);
        lockOrder.verify(dao).lockDeliveryHeader(anyMap());
        lockOrder.verify(dao).selectDelivery(anyMap());
        lockOrder.verify(dao).selectDeliveryDetails(anyMap());
        lockOrder.verify(dao).lockSourceOrder(anyMap());
        org.mockito.InOrder deleteOrder = inOrder(dao, history);
        deleteOrder.verify(dao).softDeleteDeliveryHeader(anyMap());
        deleteOrder.verify(history).recordDelete(ChangeDoc.SALES_DELIVERY, 71L, "user01", 501L,
                stored.getDeliveryNo(), stored);
        assertThat(stored.getDetails()).hasSize(1);
        assertStatus(HttpStatus.NOT_FOUND, () ->
                service.deleteDelivery(71L, "user01", 501L));
    }

    @Test
    void deleteUsesFreshHeaderSnapshotAfterLockingTheDelivery() throws Exception {
        SalesDeliveryVO fresh = storedOrderDelivery("2");
        fresh.setDeliveryNo("SD-FRESH");
        fresh.setRemark("latest");
        egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailVO freshDetail =
                storedDetail("2");
        freshDetail.setSalesOrderId(301L);
        fresh.setDetails(Collections.singletonList(freshDetail));
        when(dao.selectDelivery(anyMap())).thenReturn(fresh, fresh);
        when(dao.lockDeliveryHeader(anyMap())).thenReturn(storedOrderDelivery("2"));
        when(dao.selectDeliveryDetails(anyMap())).thenReturn(fresh.getDetails(), fresh.getDetails());
        when(dao.lockSourceOrder(anyMap())).thenReturn(orderSnapshot());
        when(dao.softDeleteDeliveryHeader(anyMap())).thenReturn(1);

        service.deleteDelivery(71L, "user01", 501L);

        verify(dao).lockSourceOrder(argThat(
                params -> Long.valueOf(301L).equals(params.get("salesOrderId"))));
        verify(history).recordDelete(ChangeDoc.SALES_DELIVERY, 71L, "user01", 501L,
                "SD-FRESH", fresh);
    }

    @Test
    void requiresPrincipalAndDateBoundStatusPeriod() throws Exception {
        assertStatus(HttpStatus.UNAUTHORIZED, () ->
                service.listStatus(null, "user01", new SalesDeliveryStatusSearchVO()));
        SalesDeliveryStatusSearchVO search = new SalesDeliveryStatusSearchVO();
        search.setDeliveryDtFrom("2026-11-01");
        assertStatus(HttpStatus.BAD_REQUEST, () -> service.listStatus(71L, "user01", search));
        verify(dao, never()).selectDeliveryStatus(anyMap());
    }

    @Test
    void statusSearchParsesRequiredDateBoundsAndScopesTenant() throws Exception {
        when(dao.selectDeliveryStatus(anyMap())).thenReturn(Collections.emptyList());
        SalesDeliveryStatusSearchVO search = new SalesDeliveryStatusSearchVO();
        search.setDeliveryDtFrom("2026-11-01");
        search.setDeliveryDtTo("2026-11-30");

        service.listStatus(72L, "user02", search);

        verify(dao).selectDeliveryStatus(argThat(params ->
                Long.valueOf(72L).equals(params.get("tenantId"))
                        && "user02".equals(params.get("userId"))
                        && LocalDate.of(2026, 11, 1).equals(params.get("deliveryDtFrom"))
                        && LocalDate.of(2026, 11, 30).equals(params.get("deliveryDtTo"))));
    }

    @Test
    void sourceOrderSearchAppliesRequiredDateAndAllFiltersWithinTenantLimit() throws Exception {
        when(dao.selectSourceOrders(anyMap())).thenReturn(Collections.<SalesDeliverySourceOrderVO>emptyList());

        SalesDeliverySourceOrderSearchVO search = new SalesDeliverySourceOrderSearchVO();
        search.setKeyword("SO");
        search.setOrderDtFrom("2026-11-01");
        search.setOrderDtTo("2026-11-30");
        search.setOrderNo("SO-7");
        search.setCustomerKeyword("C10");
        search.setMaterialKeyword("M20");
        search.setPlanNo("DP-2");
        search.setPlanDtFrom("2026-11-05");
        search.setPlanDtTo("2026-11-20");
        service.listSourceOrders(71L, search);

        verify(dao).selectSourceOrders(argThat(params ->
                Long.valueOf(71L).equals(params.get("tenantId"))
                        && Integer.valueOf(200).equals(params.get("limit"))
                        && "SO".equals(params.get("keyword"))
                        && LocalDate.of(2026, 11, 1).equals(params.get("orderDtFrom"))
                        && LocalDate.of(2026, 11, 30).equals(params.get("orderDtTo"))
                        && "SO-7".equals(params.get("orderNo"))
                        && "C10".equals(params.get("customerKeyword"))
                        && "M20".equals(params.get("materialKeyword"))
                        && "DP-2".equals(params.get("planNo"))
                        && LocalDate.of(2026, 11, 5).equals(params.get("planDtFrom"))
                        && LocalDate.of(2026, 11, 20).equals(params.get("planDtTo"))));
    }

    @Test
    void sourceOrderSearchRejectsMissingInvalidAndReversedDateRanges() throws Exception {
        SalesDeliverySourceOrderSearchVO missingOrderDate = new SalesDeliverySourceOrderSearchVO();
        assertThatThrownBy(() -> service.listSourceOrders(71L, missingOrderDate))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("수주일자");
        verifyNoInteractions(dao);

        SalesDeliverySourceOrderSearchVO reversedOrderDate = new SalesDeliverySourceOrderSearchVO();
        reversedOrderDate.setOrderDtFrom("2026-11-30");
        reversedOrderDate.setOrderDtTo("2026-11-01");
        assertThatThrownBy(() -> service.listSourceOrders(71L, reversedOrderDate))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("수주일자");

        SalesDeliverySourceOrderSearchVO reversedPlanDate = new SalesDeliverySourceOrderSearchVO();
        reversedPlanDate.setOrderDtFrom("2026-11-01");
        reversedPlanDate.setOrderDtTo("2026-11-30");
        reversedPlanDate.setPlanDtFrom("2026-11-20");
        reversedPlanDate.setPlanDtTo("2026-11-05");
        assertThatThrownBy(() -> service.listSourceOrders(71L, reversedPlanDate))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("계획일자");
        verifyNoInteractions(dao);
    }

    // ---- 수주 부가세 설정에 따른 납품 금액 ----

    private SalesDeliverySourceOrderHeaderVO taxedOrder(Long id, String taxType, String vatIncludedAt) {
        SalesDeliverySourceOrderHeaderVO order = orderSnapshot();
        order.setSalesOrderId(id);
        order.setTaxType(taxType);
        order.setVatIncludedAt(vatIncludedAt);
        return order;
    }

    private SalesDeliveryDetailRequestVO pricedOrderDetail(String quantity, String unitPrice) {
        SalesDeliveryDetailRequestVO detail = orderDetail(quantity);
        detail.setUnitPrice(new BigDecimal(unitPrice));
        detail.setVatAmt(null);
        return detail;
    }

    private List<Map<String, Object>> createAndCaptureDetails(SalesDeliveryRequestVO payload, int expected)
            throws Exception {
        SalesDeliveryVO reloaded = new SalesDeliveryVO();
        reloaded.setCreatedBy("user01");
        when(dao.selectDelivery(anyMap())).thenReturn(reloaded);
        when(dao.selectDeliveryDetails(anyMap())).thenReturn(Collections.<SalesDeliveryDetailVO>emptyList());
        service.createDelivery(71L, "user01", payload);
        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> saved = ArgumentCaptor.forClass(Map.class);
        verify(dao, org.mockito.Mockito.times(expected)).insertDeliveryDetail(saved.capture());
        return saved.getAllValues();
    }

    @Test
    void 영세_수주를_납품하면_세액이_0이다() throws Exception {
        when(dao.lockSourceOrder(anyMap())).thenReturn(taxedOrder(300L, "ZERO_RATED", "N"));
        when(dao.selectSourcePlanDetail(anyMap())).thenReturn(sourceLine("10", "10", "0"));
        SalesDeliveryRequestVO payload = orderPayload("2");
        payload.setDetails(Collections.singletonList(pricedOrderDetail("2", "10")));

        Map<String, Object> line = createAndCaptureDetails(payload, 1).get(0);

        assertThat((BigDecimal) line.get("supplyAmt")).isEqualByComparingTo("20.00");
        assertThat((BigDecimal) line.get("vatAmt")).isEqualByComparingTo("0.00");
        assertThat((BigDecimal) line.get("totalAmt")).isEqualByComparingTo("20.00");
    }

    @Test
    void 포함_수주를_납품하면_공급가는_총액나누기_1점1이다() throws Exception {
        when(dao.lockSourceOrder(anyMap())).thenReturn(taxedOrder(300L, "TAXABLE", "Y"));
        when(dao.selectSourcePlanDetail(anyMap())).thenReturn(sourceLine("10", "10", "0"));
        SalesDeliveryRequestVO payload = orderPayload("10");
        payload.setDetails(Collections.singletonList(pricedOrderDetail("10", "10")));

        Map<String, Object> line = createAndCaptureDetails(payload, 1).get(0);

        assertThat((BigDecimal) line.get("supplyAmt")).isEqualByComparingTo("90.91");
        assertThat((BigDecimal) line.get("vatAmt")).isEqualByComparingTo("9.09");
        assertThat((BigDecimal) line.get("totalAmt")).isEqualByComparingTo("100.00");
    }

    @Test
    void 여러_수주를_묶은_납품은_행별로_자기_수주_기준이다() throws Exception {
        SalesDeliveryRequestVO payload = orderPayload("2");
        SalesDeliveryDetailRequestVO first = pricedOrderDetail("2", "10");
        first.setSalesOrderId(300L);
        SalesDeliveryDetailRequestVO second = pricedOrderDetail("3", "10");
        second.setSalesOrderId(301L);
        second.setSalesOrderDetailId(401L);
        second.setSalesDeliveryPlanDetailId(901L);
        second.setMaterialId(21L);
        payload.setDetails(Arrays.asList(first, second));
        when(dao.lockSourceOrder(anyMap())).thenReturn(
                taxedOrder(300L, "ZERO_RATED", "N"), taxedOrder(301L, "TAXABLE", "Y"));
        SalesDeliverySourceOrderVO secondLine = sourceLine("10", "10", "0");
        secondLine.setSalesOrderId(301L);
        secondLine.setSalesOrderDetailId(401L);
        secondLine.setSalesDeliveryPlanDetailId(901L);
        secondLine.setMaterialId(21L);
        when(dao.selectSourcePlanDetail(anyMap())).thenReturn(sourceLine("10", "10", "0"), secondLine);

        List<Map<String, Object>> lines = createAndCaptureDetails(payload, 2);

        assertThat((BigDecimal) lines.get(0).get("supplyAmt")).isEqualByComparingTo("20.00");
        assertThat((BigDecimal) lines.get(0).get("vatAmt")).isEqualByComparingTo("0.00");
        assertThat((BigDecimal) lines.get(0).get("totalAmt")).isEqualByComparingTo("20.00");
        assertThat((BigDecimal) lines.get(1).get("supplyAmt")).isEqualByComparingTo("27.27");
        assertThat((BigDecimal) lines.get(1).get("vatAmt")).isEqualByComparingTo("2.73");
        assertThat((BigDecimal) lines.get(1).get("totalAmt")).isEqualByComparingTo("30.00");
    }

    @Test
    void 직납품은_과세_미포함이다() throws Exception {
        SalesDeliveryRequestVO payload = directPayload();
        payload.getDetails().get(0).setUnitPrice(new BigDecimal("10"));
        payload.getDetails().get(0).setVatAmt(null);

        Map<String, Object> line = createAndCaptureDetails(payload, 1).get(0);

        verify(dao, never()).lockSourceOrder(anyMap());
        assertThat((BigDecimal) line.get("supplyAmt")).isEqualByComparingTo("20.00");
        assertThat((BigDecimal) line.get("vatAmt")).isEqualByComparingTo("2.00");
        assertThat((BigDecimal) line.get("totalAmt")).isEqualByComparingTo("22.00");
    }

    @Test
    void 기존_과세_미포함_수주_납품_금액은_변하지_않는다() throws Exception {
        // 헤더의 부가세 값이 없는 기존 수주(null)와 명시적 과세·미포함은 기존 계산식(공급가 x 10%)과 같다.
        for (SalesDeliverySourceOrderHeaderVO header : Arrays.asList(
                taxedOrder(300L, null, null), taxedOrder(300L, "TAXABLE", "N"))) {
            org.mockito.Mockito.reset(dao);
            when(dao.existsActiveCustomer(anyMap())).thenReturn(true);
            when(dao.existsActiveMaterial(anyMap())).thenReturn(true);
            when(dao.insertDeliveryHeader(anyMap())).thenReturn(501L);
            when(dao.insertDeliveryDetail(anyMap())).thenReturn(601L);
            when(dao.adjustShippedQty(anyMap())).thenReturn(1);
            when(dao.adjustPlanDeliveredQty(anyMap())).thenReturn(1);
            when(dao.lockSourceOrder(anyMap())).thenReturn(header);
            when(dao.selectSourcePlanDetail(anyMap())).thenReturn(sourceLine("10", "10", "0"));
            SalesDeliveryRequestVO payload = orderPayload("3");
            payload.setDetails(Collections.singletonList(pricedOrderDetail("3", "1.25")));

            Map<String, Object> line = createAndCaptureDetails(payload, 1).get(0);

            assertThat((BigDecimal) line.get("supplyAmt")).isEqualTo(new BigDecimal("3.75"));
            assertThat((BigDecimal) line.get("vatAmt")).isEqualTo(new BigDecimal("0.38"));
            assertThat((BigDecimal) line.get("totalAmt")).isEqualTo(new BigDecimal("4.13"));
        }
    }

    @Test
    void 영세_수주에_세액_입력은_400() throws Exception {
        when(dao.lockSourceOrder(anyMap())).thenReturn(taxedOrder(300L, "ZERO_RATED", "N"));
        when(dao.selectSourcePlanDetail(anyMap())).thenReturn(sourceLine("10", "10", "0"));
        SalesDeliveryRequestVO payload = orderPayload("2");
        SalesDeliveryDetailRequestVO detail = pricedOrderDetail("2", "10");
        detail.setVatAmt(new BigDecimal("1"));
        payload.setDetails(Collections.singletonList(detail));

        assertThatThrownBy(() -> service.createDelivery(71L, "user01", payload))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("영세·면세는 세액을 입력할 수 없습니다.")
                .extracting(error -> ((ResponseStatusException) error).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        verify(dao, never()).insertDeliveryHeader(anyMap());
    }

    // ---- 재고 연계 (사양서 20261209_004 3.3·3.4절) ----

    @Test
    void create_postsLedgerPerLotAfterLockInOrder() throws Exception {
        SalesDeliveryRequestVO payload = stockPayload(stockDetail(20L, "2", lot(900L, "1.5"), lot(901L, "0.5")));
        when(dao.insertDeliveryLot(anyMap())).thenReturn(7001L, 7002L);
        stubReload();

        service.createDelivery(71L, "user01", payload);

        org.mockito.InOrder order = inOrder(recorder, dao, history);
        order.verify(recorder).lockStock(eq(71L), isNull(), argThat(keys -> keys.size() == 2
                && Long.valueOf(30L).equals(keys.get(0).getWarehouseId())
                && Long.valueOf(20L).equals(keys.get(0).getMaterialId())));
        order.verify(recorder).hasEnough(eq(71L), eq(20L), eq(30L), any(), isNull());
        order.verify(dao).insertDeliveryHeader(anyMap());
        order.verify(dao).insertDeliveryDetail(argThat(p -> "APPLIED".equals(p.get("stockStatus"))
                && Long.valueOf(30L).equals(p.get("warehouseId"))));
        order.verify(dao).insertDeliveryLot(argThat(p -> Long.valueOf(601L).equals(p.get("salesDeliveryDetailId"))
                && Integer.valueOf(1).equals(p.get("lotSeq")) && Long.valueOf(30L).equals(p.get("warehouseId"))));
        order.verify(recorder).recordOutbound(eq(71L), eq("user01"), eq(501L), eq("SD-20261104-0001"),
                eq(LocalDate.of(2026, 11, 4)), eq(7001L), eq(20L), eq(30L), eq(""), eq(900L),
                argThat(q -> q.compareTo(new BigDecimal("1.5")) == 0));
        order.verify(dao).insertDeliveryLot(argThat(p -> Integer.valueOf(2).equals(p.get("lotSeq"))));
        order.verify(recorder).recordOutbound(eq(71L), eq("user01"), eq(501L), eq("SD-20261104-0001"),
                eq(LocalDate.of(2026, 11, 4)), eq(7002L), eq(20L), eq(30L), eq(""), eq(901L),
                argThat(q -> q.compareTo(new BigDecimal("0.5")) == 0));
        order.verify(history).recordCreateWithSnapshot(any(), any(), any(), any(), any(), any());
    }

    @Test
    void create_shortageWithoutConsent_throws409_andNoLedger() throws Exception {
        when(recorder.hasEnough(any(), any(), any(), any(), any())).thenReturn(false);
        SalesDeliveryRequestVO payload = stockPayload(stockDetail(20L, "2", lot(900L, "2")));

        assertStatus(HttpStatus.CONFLICT, () -> service.createDelivery(71L, "user01", payload));

        verify(dao, never()).insertDeliveryHeader(anyMap());
        verify(dao, never()).insertDeliveryDetail(anyMap());
        verify(recorder, never()).recordOutbound(any(), any(), any(), any(), any(), any(), any(), any(), any(),
                any(), any());
        verify(history, never()).recordCreateWithSnapshot(any(), any(), any(), any(), any(), any());
    }

    @Test
    void create_shortageWithConsent_lotsPresent_stillThrows409() throws Exception {
        // 동의는 납품 단위 플래그다. LOT를 보낸(정상 배정) 상세가 부족하면 동의가 있어도 조용히 미처리로 바꾸지 않는다.
        when(recorder.hasEnough(any(), any(), any(), any(), any())).thenReturn(false);
        SalesDeliveryRequestVO payload = stockPayload(stockDetail(20L, "2", lot(900L, "2")));
        payload.setAllowStockPending(Boolean.TRUE);

        assertStatus(HttpStatus.CONFLICT, () -> service.createDelivery(71L, "user01", payload));

        verify(dao, never()).insertDeliveryHeader(anyMap());
        verify(dao, never()).insertDeliveryDetail(anyMap());
        verify(recorder, never()).recordOutbound(any(), any(), any(), any(), any(), any(), any(), any(), any(),
                any(), any());
    }

    @Test
    void create_shortageWithConsent_lotsEmpty_marksPending_andNoLedger() throws Exception {
        stubOrderAndLine("10", "10", "0");
        SalesDeliveryRequestVO payload = orderPayload("2");
        SalesDeliveryDetailRequestVO detail = payload.getDetails().get(0);
        detail.setWarehouseId(30L);
        detail.setLots(Collections.<egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotRequestVO>emptyList());
        payload.setAllowStockPending(Boolean.TRUE);
        stubReload();

        service.createDelivery(71L, "user01", payload);

        verify(dao).insertDeliveryDetail(argThat(p -> "PENDING".equals(p.get("stockStatus"))
                && Long.valueOf(30L).equals(p.get("warehouseId"))));
        verify(dao, never()).insertDeliveryLot(anyMap());
        verify(recorder, never()).recordOutbound(any(), any(), any(), any(), any(), any(), any(), any(), any(),
                any(), any());
        verify(dao).adjustShippedQty(argThat(p -> new BigDecimal("2.00").equals(p.get("deltaQty"))));
        verify(dao).adjustPlanDeliveredQty(argThat(p -> new BigDecimal("2.00").equals(p.get("deltaQty"))));
    }

    @Test
    void create_mixedLines_onlyShortageLinePending() throws Exception {
        // 부족해서 사용자가 미처리에 동의한 상세는 LOT 없이 온다(프론트 deliveryStockPayload).
        SalesDeliveryRequestVO payload = stockPayload(stockDetail(20L, "2", lot(900L, "2")),
                stockDetail(21L, "3"));
        payload.setAllowStockPending(Boolean.TRUE);
        when(dao.insertDeliveryLot(anyMap())).thenReturn(7001L);
        stubReload();

        service.createDelivery(71L, "user01", payload);

        ArgumentCaptor<Map<String, Object>> details = ArgumentCaptor.forClass(Map.class);
        verify(dao, org.mockito.Mockito.times(2)).insertDeliveryDetail(details.capture());
        assertThat(details.getAllValues().get(0)).containsEntry("stockStatus", "APPLIED");
        assertThat(details.getAllValues().get(1)).containsEntry("stockStatus", "PENDING");
        verify(dao).insertDeliveryLot(argThat(p -> Long.valueOf(601L).equals(p.get("salesDeliveryDetailId"))));
        verify(recorder).recordOutbound(eq(71L), eq("user01"), eq(501L), any(), any(), eq(7001L), eq(20L),
                eq(30L), eq(""), eq(900L), any());
        verify(recorder, org.mockito.Mockito.times(1)).recordOutbound(any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any(), any());
    }

    @Test
    void create_missingLotsWithoutConsent_is400() throws Exception {
        SalesDeliveryRequestVO payload = stockPayload(stockDetail(20L, "2"));

        assertStatus(HttpStatus.BAD_REQUEST, () -> service.createDelivery(71L, "user01", payload));

        verify(dao, never()).insertDeliveryHeader(anyMap());
        verify(recorder, never()).lockStock(any(), any(), any());
    }

    @Test
    void create_lotSumMismatch_is400() throws Exception {
        SalesDeliveryRequestVO payload = stockPayload(stockDetail(20L, "2", lot(900L, "1"), lot(901L, "0.5")));
        payload.setAllowStockPending(Boolean.TRUE);

        assertStatus(HttpStatus.BAD_REQUEST, () -> service.createDelivery(71L, "user01", payload));

        verify(dao, never()).insertDeliveryHeader(anyMap());
        verify(recorder, never()).lockStock(any(), any(), any());
    }

    @Test
    void update_reversesAppliedLotsThenRecords() throws Exception {
        SalesDeliveryVO stored = storedDirectDelivery(directStored(601L, "APPLIED"));
        stubStoredDelivery(stored);
        when(dao.selectDeliveryLots(anyMap())).thenReturn(Collections.singletonList(lotRow(7001L, 601L, 900L)));
        when(dao.insertDeliveryDetail(anyMap())).thenReturn(602L);
        when(dao.insertDeliveryLot(anyMap())).thenReturn(7002L);
        SalesDeliveryRequestVO payload = stockPayload(stockDetail(20L, "2", lot(901L, "2")));

        service.updateDelivery(71L, "user01", 501L, payload);

        org.mockito.InOrder order = inOrder(recorder, dao, history);
        order.verify(recorder).lockStock(eq(71L), eq(501L), argThat(keys -> keys.size() == 1));
        order.verify(recorder).hasEnough(eq(71L), eq(20L), eq(30L), any(), eq(501L));
        order.verify(recorder).reverseLot(71L, "user01", 7001L);
        order.verify(dao).deleteDeliveryLots(anyMap());
        order.verify(dao).deleteDeliveryDetails(anyMap());
        order.verify(dao).insertDeliveryDetail(argThat(p -> "APPLIED".equals(p.get("stockStatus"))));
        order.verify(dao).insertDeliveryLot(argThat(p -> Long.valueOf(602L).equals(p.get("salesDeliveryDetailId"))));
        order.verify(recorder).recordOutbound(eq(71L), eq("user01"), eq(501L), eq("SD-20261104-0016"),
                eq(LocalDate.of(2026, 11, 4)), eq(7002L), eq(20L), eq(30L), eq(""), eq(901L), any());
        order.verify(history).recordUpdate(any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void update_pendingLineHasNothingToReverse() throws Exception {
        SalesDeliveryVO stored = storedDirectDelivery(directStored(601L, "PENDING"));
        stubStoredDelivery(stored);
        SalesDeliveryRequestVO payload = stockPayload(stockDetail(20L, "2"));
        payload.setAllowStockPending(Boolean.TRUE);

        service.updateDelivery(71L, "user01", 501L, payload);

        verify(recorder, never()).reverseLot(any(), any(), any());
        verify(recorder, never()).recordOutbound(any(), any(), any(), any(), any(), any(), any(), any(), any(),
                any(), any());
        verify(dao).insertDeliveryDetail(argThat(p -> "PENDING".equals(p.get("stockStatus"))));
        verify(dao, never()).insertDeliveryLot(anyMap());
    }

    @Test
    void update_naRowsStayNaAndSkipStock() throws Exception {
        SalesDeliveryVO stored = storedDirectDelivery(directStored(601L, "NA"));
        stubStoredDelivery(stored);
        SalesDeliveryRequestVO payload = stockPayload(stockDetail(20L, "2", lot(900L, "2")));

        service.updateDelivery(71L, "user01", 501L, payload);

        org.mockito.Mockito.verifyNoInteractions(recorder);
        verify(dao).insertDeliveryDetail(argThat(p -> "NA".equals(p.get("stockStatus"))
                && p.get("warehouseId") == null));
        verify(dao, never()).insertDeliveryLot(anyMap());
        verify(history).recordUpdate(any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void delete_reversesOnlyAppliedLots() throws Exception {
        SalesDeliveryVO stored = storedDirectDelivery(directStored(601L, "APPLIED"), directStored(602L, "PENDING"));
        stubStoredDelivery(stored);
        when(dao.softDeleteDeliveryHeader(anyMap())).thenReturn(1);
        when(dao.selectDeliveryLots(anyMap())).thenReturn(Arrays.asList(lotRow(7001L, 601L, 900L),
                lotRow(7002L, 601L, 901L)));

        service.deleteDelivery(71L, "user01", 501L);

        org.mockito.InOrder order = inOrder(recorder, dao, history);
        order.verify(recorder).lockStock(eq(71L), eq(501L), any());
        order.verify(recorder).reverseLot(71L, "user01", 7001L);
        order.verify(recorder).reverseLot(71L, "user01", 7002L);
        order.verify(dao).softDeleteDeliveryHeader(anyMap());
        order.verify(history).recordDelete(any(), any(), any(), any(), any(), any());
        verify(recorder, org.mockito.Mockito.times(2)).reverseLot(any(), any(), any());
        verify(recorder, never()).recordOutbound(any(), any(), any(), any(), any(), any(), any(), any(), any(),
                any(), any());
    }

    @Test
    void delete_cascadesAutoIssuedStatementBeforeSoftDelete() throws Exception {
        SalesDeliveryVO stored = storedDirectDelivery(directStored(601L, "NA"));
        stubStoredDelivery(stored);
        when(dao.softDeleteDeliveryHeader(anyMap())).thenReturn(1);
        when(statementService.deleteAutoIssuedByDelivery(71L, "user01", 501L)).thenReturn(1);

        service.deleteDelivery(71L, "user01", 501L);

        org.mockito.InOrder order = inOrder(dao, statementService, history);
        order.verify(dao).countClosedDetails(anyMap());
        order.verify(statementService).deleteAutoIssuedByDelivery(71L, "user01", 501L);
        order.verify(dao).countStatementedOrClosedDetails(anyMap());
        order.verify(dao).softDeleteDeliveryHeader(anyMap());
        order.verify(history).recordDelete(any(), any(), any(), any(), any(), any());
    }

    @Test
    void delete_rejectsClosedDeliveryWithoutTouchingStatements() throws Exception {
        SalesDeliveryVO stored = storedDirectDelivery(directStored(601L, "NA"));
        stubStoredDelivery(stored);
        when(dao.countClosedDetails(anyMap())).thenReturn(1);

        assertStatus(HttpStatus.CONFLICT, () -> service.deleteDelivery(71L, "user01", 501L));

        verify(statementService, never()).deleteAutoIssuedByDelivery(any(), any(), any());
        verify(dao, never()).softDeleteDeliveryHeader(anyMap());
    }

    @Test
    void delete_rejectsWhenManualOrMixedStatementRemains() throws Exception {
        SalesDeliveryVO stored = storedDirectDelivery(directStored(601L, "NA"));
        stubStoredDelivery(stored);
        when(dao.countStatementedOrClosedDetails(anyMap())).thenReturn(1);

        assertStatus(HttpStatus.CONFLICT, () -> service.deleteDelivery(71L, "user01", 501L));

        verify(dao, never()).softDeleteDeliveryHeader(anyMap());
        verify(history, never()).recordDelete(any(), any(), any(), any(), any(), any());
    }

    @Test
    void delete_doesNotProceedWhenCascadeStatementDeleteFails() throws Exception {
        SalesDeliveryVO stored = storedDirectDelivery(directStored(601L, "NA"));
        stubStoredDelivery(stored);
        when(statementService.deleteAutoIssuedByDelivery(71L, "user01", 501L))
                .thenThrow(new ResponseStatusException(HttpStatus.CONFLICT, "마감"));

        assertStatus(HttpStatus.CONFLICT, () -> service.deleteDelivery(71L, "user01", 501L));

        verify(dao, never()).softDeleteDeliveryHeader(anyMap());
    }

    @Test
    void getDelivery_marksCascadeDeletableAndBlockingStatements() throws Exception {
        SalesDeliveryVO stored = storedDirectDelivery(directStored(601L, "NA"));
        when(dao.selectDelivery(anyMap())).thenReturn(stored);
        when(dao.selectDeliveryDetails(anyMap())).thenReturn(stored.getDetails());
        Map<String, Object> auto = new java.util.HashMap<String, Object>();
        auto.put("statementNo", "TS-1");
        auto.put("issueSource", "AUTO");
        auto.put("foreignDetailCount", 0L);
        Map<String, Object> manual = new java.util.HashMap<String, Object>(auto);
        manual.put("statementNo", "TS-2");
        manual.put("issueSource", "MANUAL");
        when(statementService.listByDelivery(71L, 501L)).thenReturn(Arrays.asList(auto, manual));

        SalesDeliveryVO result = service.getDelivery(71L, "user01", 501L);

        assertThat(result.getAutoStatementNos()).containsExactly("TS-1");
        assertThat(result.getStatementBlocksDelete()).isTrue();
    }

    @Test
    void delete_withoutAppliedLinesDoesNotTouchStock() throws Exception {
        SalesDeliveryVO stored = storedDirectDelivery(directStored(601L, "NA"));
        stubStoredDelivery(stored);
        when(dao.softDeleteDeliveryHeader(anyMap())).thenReturn(1);

        service.deleteDelivery(71L, "user01", 501L);

        org.mockito.Mockito.verifyNoInteractions(recorder);
        verify(dao).softDeleteDeliveryHeader(anyMap());
    }

    @Test
    void processStock_convertsPendingToApplied() throws Exception {
        SalesDeliveryVO stored = storedDirectDelivery(directStored(601L, "PENDING"));
        stubStoredDelivery(stored);
        when(dao.updateDetailStock(anyMap())).thenReturn(1);
        when(dao.insertDeliveryLot(anyMap())).thenReturn(7001L, 7002L);

        service.processStock(71L, "user01", 501L, processRequest(601L, lot(900L, "1.5"), lot(901L, "0.5")));

        org.mockito.InOrder order = inOrder(recorder, dao, history);
        order.verify(dao).lockDeliveryHeader(anyMap());
        order.verify(recorder).lockStock(eq(71L), eq(501L), argThat(keys -> keys.size() == 2));
        order.verify(recorder).hasEnough(eq(71L), eq(20L), eq(30L), any(), isNull());
        order.verify(dao).updateDetailStock(argThat(p -> Long.valueOf(601L).equals(p.get("salesDeliveryDetailId"))
                && Long.valueOf(30L).equals(p.get("warehouseId")) && "APPLIED".equals(p.get("stockStatus"))
                && p.get("processedAt") != null && "user01".equals(p.get("processedBy"))));
        order.verify(dao).insertDeliveryLot(argThat(p -> Long.valueOf(601L).equals(p.get("salesDeliveryDetailId"))
                && Integer.valueOf(1).equals(p.get("lotSeq"))));
        order.verify(recorder).recordOutbound(eq(71L), eq("user01"), eq(501L), eq("SD-20261104-0016"),
                eq(TODAY), eq(7001L), eq(20L), eq(30L), eq(""), eq(900L), any());
        order.verify(dao).insertDeliveryLot(argThat(p -> Long.valueOf(601L).equals(p.get("salesDeliveryDetailId"))
                && Integer.valueOf(2).equals(p.get("lotSeq"))));
        order.verify(recorder).recordOutbound(eq(71L), eq("user01"), eq(501L), eq("SD-20261104-0016"),
                eq(TODAY), eq(7002L), eq(20L), eq(30L), eq(""), eq(901L), any());
        order.verify(history).recordUpdate(any(), any(), any(), any(), any(), any(), any());
        verify(dao, never()).adjustShippedQty(anyMap());
        verify(dao, never()).adjustPlanDeliveredQty(anyMap());
        verify(dao, never()).insertDeliveryDetail(anyMap());
        verify(dao, never()).deleteDeliveryDetails(anyMap());
        verify(dao, never()).updateDeliveryHeader(anyMap());
    }

    @Test
    void processStock_rejectsQtyPriceChange_andWorksWithStatement() throws Exception {
        SalesDeliveryVO stored = storedDirectDelivery(directStored(601L, "PENDING"));
        stubStoredDelivery(stored);
        when(dao.countStatementedOrClosedDetails(anyMap())).thenReturn(1);
        when(dao.updateDetailStock(anyMap())).thenReturn(1);
        when(dao.insertDeliveryLot(anyMap())).thenReturn(7001L);

        service.processStock(71L, "user01", 501L, processRequest(601L, lot(900L, "2")));
        verify(dao, never()).countStatementedOrClosedDetails(anyMap());

        // 수량 변경(LOT 합계 ≠ 저장 수량)은 400, 금액·단가는 요청에 담을 수 없고 저장값을 건드리지 않는다.
        assertStatus(HttpStatus.BAD_REQUEST, () ->
                service.processStock(71L, "user01", 501L, processRequest(601L, lot(900L, "3"))));
        verify(dao, never()).updateDeliveryHeader(anyMap());
        verify(dao, never()).insertDeliveryDetail(anyMap());
        verify(dao, never()).adjustShippedQty(anyMap());
    }

    @Test
    void processStock_rejectsNonPendingDetailAndShortage() throws Exception {
        stubStoredDelivery(storedDirectDelivery(directStored(601L, "APPLIED")));
        assertStatus(HttpStatus.CONFLICT, () ->
                service.processStock(71L, "user01", 501L, processRequest(601L, lot(900L, "2"))));
        assertStatus(HttpStatus.BAD_REQUEST, () ->
                service.processStock(71L, "user01", 501L, processRequest(999L, lot(900L, "2"))));

        org.mockito.Mockito.reset(dao);
        stubStoredDelivery(storedDirectDelivery(directStored(601L, "PENDING")));
        when(recorder.hasEnough(any(), any(), any(), any(), any())).thenReturn(false);
        assertStatus(HttpStatus.CONFLICT, () ->
                service.processStock(71L, "user01", 501L, processRequest(601L, lot(900L, "2"))));
        verify(dao, never()).updateDetailStock(anyMap());
        verify(recorder, never()).recordOutbound(any(), any(), any(), any(), any(), any(), any(), any(), any(),
                any(), any());
        verify(history, never()).recordUpdate(any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void processStock_rejectsClosedPeriod() throws Exception {
        stubStoredDelivery(storedDirectDelivery(directStored(601L, "PENDING")));
        when(dao.updateDetailStock(anyMap())).thenReturn(1);
        when(dao.insertDeliveryLot(anyMap())).thenReturn(7001L);
        org.mockito.Mockito.doThrow(new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "재고마감(2026-12-31) 이전 일자는 입출고를 처리할 수 없습니다."))
                .when(recorder).recordOutbound(any(), any(), any(), any(), eq(TODAY), any(), any(), any(),
                        any(), any(), any());

        assertStatus(HttpStatus.BAD_REQUEST, () ->
                service.processStock(71L, "user01", 501L, processRequest(601L, lot(900L, "2"))));

        verify(history, never()).recordUpdate(any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void update_shortageWithoutConsent_is409_andNothingReversedOrSaved() throws Exception {
        stubStoredDelivery(storedDirectDelivery(directStored(601L, "APPLIED")));
        when(dao.selectDeliveryLots(anyMap())).thenReturn(Collections.singletonList(lotRow(7001L, 601L, 900L)));
        when(recorder.hasEnough(any(), any(), any(), any(), any())).thenReturn(false);
        SalesDeliveryRequestVO payload = stockPayload(stockDetail(20L, "2", lot(901L, "2")));

        assertStatus(HttpStatus.CONFLICT, () -> service.updateDelivery(71L, "user01", 501L, payload));

        verify(recorder).lockStock(eq(71L), eq(501L), any());
        verify(recorder, never()).reverseLot(any(), any(), any());
        verify(recorder, never()).recordOutbound(any(), any(), any(), any(), any(), any(), any(), any(), any(),
                any(), any());
        verify(dao, never()).updateDeliveryHeader(anyMap());
        verify(dao, never()).deleteDeliveryLots(anyMap());
        verify(dao, never()).deleteDeliveryDetails(anyMap());
        verify(history, never()).recordUpdate(any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void update_appliedLineNowShortWithConsent_lotsPresent_is409_andNothingReversed() throws Exception {
        stubStoredDelivery(storedDirectDelivery(directStored(601L, "APPLIED")));
        when(dao.selectDeliveryLots(anyMap())).thenReturn(Collections.singletonList(lotRow(7001L, 601L, 900L)));
        when(recorder.hasEnough(any(), any(), any(), any(), any())).thenReturn(false);
        SalesDeliveryRequestVO payload = stockPayload(stockDetail(20L, "2", lot(901L, "2")));
        payload.setAllowStockPending(Boolean.TRUE);

        assertStatus(HttpStatus.CONFLICT, () -> service.updateDelivery(71L, "user01", 501L, payload));

        verify(recorder, never()).reverseLot(any(), any(), any());
        verify(dao, never()).updateDeliveryHeader(anyMap());
        verify(dao, never()).deleteDeliveryDetails(anyMap());
    }

    @Test
    void update_appliedLineSentWithoutLotsWithConsent_reversesOnlyAndBecomesPending() throws Exception {
        stubStoredDelivery(storedDirectDelivery(directStored(601L, "APPLIED")));
        when(dao.selectDeliveryLots(anyMap())).thenReturn(Collections.singletonList(lotRow(7001L, 601L, 900L)));
        when(dao.insertDeliveryDetail(anyMap())).thenReturn(602L);
        SalesDeliveryRequestVO payload = stockPayload(stockDetail(20L, "2"));
        payload.setAllowStockPending(Boolean.TRUE);

        service.updateDelivery(71L, "user01", 501L, payload);

        org.mockito.InOrder order = inOrder(recorder, dao);
        order.verify(recorder).reverseLot(71L, "user01", 7001L);
        order.verify(dao).insertDeliveryDetail(argThat(p -> "PENDING".equals(p.get("stockStatus"))));
        verify(dao, never()).insertDeliveryLot(anyMap());
        verify(recorder, never()).recordOutbound(any(), any(), any(), any(), any(), any(), any(), any(), any(),
                any(), any());
    }

    @Test
    void processStock_twoPendingLinesOfSameMaterialWarehouse_combinedQtyOverStock_is409() throws Exception {
        stubStoredDelivery(storedDirectDelivery(directStored(601L, "PENDING"), directStored(602L, "PENDING")));
        // 가용 3: 한 줄(2)은 되지만 합산(2+2)은 부족하다.
        when(recorder.hasEnough(any(), any(), any(), any(), any())).thenAnswer(invocation -> {
            List<egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotRequestVO> lots =
                    invocation.getArgument(3);
            BigDecimal sum = BigDecimal.ZERO;
            for (egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotRequestVO lot : lots) {
                sum = sum.add(lot.getQty());
            }
            return sum.compareTo(new BigDecimal("3")) <= 0;
        });
        egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStockProcessRequestVO request =
                processRequest(601L, lot(900L, "2"));
        request.setDetails(Arrays.asList(request.getDetails().get(0),
                processRequest(602L, lot(900L, "2")).getDetails().get(0)));

        assertStatus(HttpStatus.CONFLICT, () -> service.processStock(71L, "user01", 501L, request));

        ArgumentCaptor<List<egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotRequestVO>> seen =
                ArgumentCaptor.forClass(List.class);
        verify(recorder, org.mockito.Mockito.times(2)).hasEnough(eq(71L), eq(20L), eq(30L), seen.capture(), isNull());
        assertThat(seen.getAllValues().get(0)).hasSize(1);
        assertThat(seen.getAllValues().get(1)).hasSize(2);
        verify(dao, never()).updateDetailStock(anyMap());
        verify(recorder, never()).recordOutbound(any(), any(), any(), any(), any(), any(), any(), any(), any(),
                any(), any());
    }

    @Test
    void create_unusableWarehouse_is400_evenForAPendingLineWithoutLots() throws Exception {
        when(dao.existsActiveWarehouse(anyMap())).thenReturn(false);
        SalesDeliveryRequestVO withLots = stockPayload(stockDetail(20L, "2", lot(900L, "2")));
        SalesDeliveryRequestVO pending = stockPayload(stockDetail(20L, "2"));
        pending.setAllowStockPending(Boolean.TRUE);

        for (SalesDeliveryRequestVO payload : Arrays.asList(withLots, pending)) {
            assertStatus(HttpStatus.BAD_REQUEST, () -> service.createDelivery(71L, "user01", payload));
        }

        verify(dao, org.mockito.Mockito.times(2)).existsActiveWarehouse(
                argThat(p -> Long.valueOf(71L).equals(p.get("tenantId")) && Long.valueOf(30L).equals(p.get("id"))));
        verify(recorder, never()).lockStock(any(), any(), any());
        verify(dao, never()).insertDeliveryHeader(anyMap());
    }

    @Test
    void update_unusableWarehouse_is400_beforeLockingOrReversing() throws Exception {
        stubStoredDelivery(storedDirectDelivery(directStored(601L, "APPLIED")));
        when(dao.existsActiveWarehouse(anyMap())).thenReturn(false);
        SalesDeliveryRequestVO payload = stockPayload(stockDetail(20L, "2", lot(901L, "2")));

        assertStatus(HttpStatus.BAD_REQUEST, () -> service.updateDelivery(71L, "user01", 501L, payload));

        verify(recorder, never()).lockStock(any(), any(), any());
        verify(recorder, never()).reverseLot(any(), any(), any());
        verify(dao, never()).updateDeliveryHeader(anyMap());
    }

    @Test
    void processStock_unusableWarehouse_is400() throws Exception {
        stubStoredDelivery(storedDirectDelivery(directStored(601L, "PENDING")));
        when(dao.existsActiveWarehouse(anyMap())).thenReturn(false);

        assertStatus(HttpStatus.BAD_REQUEST, () ->
                service.processStock(71L, "user01", 501L, processRequest(601L, lot(900L, "2"))));

        verify(recorder, never()).lockStock(any(), any(), any());
        verify(dao, never()).updateDetailStock(anyMap());
    }

    @Test
    void getDeliveryAttachesLotsToTheirDetail() throws Exception {
        SalesDeliveryVO stored = storedDirectDelivery(directStored(601L, "APPLIED"), directStored(602L, "PENDING"));
        stored.setCreatedBy("user01");
        when(dao.selectDelivery(anyMap())).thenReturn(stored);
        when(dao.selectDeliveryDetails(anyMap())).thenReturn(stored.getDetails());
        when(dao.selectDeliveryLots(anyMap())).thenReturn(Arrays.asList(lotRow(7001L, 601L, 900L),
                lotRow(7002L, 601L, 901L)));

        SalesDeliveryVO found = service.getDelivery(71L, "user01", 501L);

        assertThat(found.getDetails().get(0).getLots()).extracting("salesDeliveryLotId")
                .containsExactly(7001L, 7002L);
        assertThat(found.getDetails().get(1).getLots()).isEmpty();
        verify(dao).selectDeliveryLots(argThat(p -> Long.valueOf(71L).equals(p.get("tenantId"))
                && Long.valueOf(501L).equals(p.get("salesDeliveryId"))));
    }

    @Test
    void statusSearchPassesStockStatusFilter() throws Exception {
        when(dao.selectDeliveryStatus(anyMap())).thenReturn(Collections.emptyList());
        SalesDeliveryStatusSearchVO search = new SalesDeliveryStatusSearchVO();
        search.setDeliveryDtFrom("2026-11-01");
        search.setDeliveryDtTo("2026-11-30");
        search.setStockStatus("PENDING");

        service.listStatus(71L, "user01", search);

        verify(dao).selectDeliveryStatus(argThat(p -> "PENDING".equals(p.get("stockStatus"))));
    }

    // ---- 납품 재고 연계 후속 A: 수정 저장의 행 맞춤·재고 분류 (사양서 20261210_001 1절, 5절 A-1~A-14)

    @Test
    void update_noteOnly_keepsAppliedRows_noLedgerCalls() throws Exception {
        followupStored();
        SalesDeliveryRequestVO payload = followupPayload();
        payload.setRemark("비고만 수정");

        service.updateDelivery(71L, "user01", 501L, payload);

        verify(recorder, never()).lockStock(any(), any(), any());
        verify(recorder, never()).hasEnough(any(), any(), any(), any(), any());
        verify(recorder, never()).reverseLot(any(), any(), any());
        verifyNoOutbound();
        verify(dao, org.mockito.Mockito.times(3)).updateDeliveryDetail(anyMap());
        verify(dao, never()).deleteDeliveryLotsByDetailIds(anyMap());
        verify(dao, never()).deleteDeliveryDetailsByIds(anyMap());
        verify(dao, never()).deleteDeliveryLots(anyMap());
        verify(dao, never()).deleteDeliveryDetails(anyMap());
        verify(dao, never()).insertDeliveryDetail(anyMap());
        verify(dao, never()).insertDeliveryLot(anyMap());
        verify(dao).updateDeliveryHeader(argThat(p -> "비고만 수정".equals(p.get("remark"))));
        verify(history).recordUpdate(any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void update_noteOnly_inClosedPeriod_succeeds() throws Exception {
        followupStored();
        ResponseStatusException closed = new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "재고마감(2026-11-30) 이전 일자는 입출고를 처리할 수 없습니다.");
        org.mockito.Mockito.doThrow(closed).when(recorder).reverseLot(any(), any(), any());
        org.mockito.Mockito.doThrow(closed).when(recorder).recordOutbound(any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any(), any());
        SalesDeliveryRequestVO payload = followupPayload();
        payload.setRemark("마감 후 비고");
        payload.getDetails().get(0).setUnitPrice(new BigDecimal("3"));

        service.updateDelivery(71L, "user01", 501L, payload);

        verify(recorder, never()).reverseLot(any(), any(), any());
        verifyNoOutbound();
        verify(dao).updateDeliveryDetail(argThat(p -> Long.valueOf(601L).equals(p.get("salesDeliveryDetailId"))
                && new BigDecimal("3").compareTo((BigDecimal) p.get("unitPrice")) == 0));
        verify(history).recordUpdate(any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void update_processedRowKept_preservesProcessedAt() throws Exception {
        followupStored();
        SalesDeliveryRequestVO payload = followupPayload();
        payload.getDetails().set(0, saved(601L, stockDetail(20L, "3", lot(900L, "3"))));

        service.updateDelivery(71L, "user01", 501L, payload);

        verify(dao, never()).updateDetailStock(argThat(p -> Long.valueOf(602L).equals(p.get("salesDeliveryDetailId"))));
        verify(recorder, never()).reverseLot(71L, "user01", 7002L);
        verify(dao).updateDetailStock(argThat(p -> Long.valueOf(601L).equals(p.get("salesDeliveryDetailId"))
                && "APPLIED".equals(p.get("stockStatus")) && p.get("processedAt") == null
                && p.get("processedBy") == null));
        verify(dao).updateDeliveryDetail(argThat(p -> Long.valueOf(602L).equals(p.get("salesDeliveryDetailId"))
                && Integer.valueOf(2).equals(p.get("lineNo"))));
    }

    @Test
    void update_qtyChangedRow_reversesAndRepostsOnlyThatRow() throws Exception {
        followupStored();
        SalesDeliveryRequestVO payload = followupPayload();
        payload.getDetails().set(0, saved(601L, stockDetail(20L, "3", lot(900L, "3"))));

        service.updateDelivery(71L, "user01", 501L, payload);

        verify(recorder).reverseLot(71L, "user01", 7001L);
        verify(recorder, org.mockito.Mockito.times(1)).reverseLot(any(), any(), any());
        verify(dao).deleteDeliveryLotsByDetailIds(argThat(p -> Arrays.asList(601L).equals(p.get("detailIds"))
                && Long.valueOf(501L).equals(p.get("salesDeliveryId")) && Long.valueOf(71L).equals(p.get("tenantId"))));
        verify(dao, never()).deleteDeliveryDetailsByIds(anyMap());
        verify(dao).insertDeliveryLot(argThat(p -> Long.valueOf(601L).equals(p.get("salesDeliveryDetailId"))
                && new BigDecimal("3").compareTo((BigDecimal) p.get("deliveryQty")) == 0));
        verify(recorder, org.mockito.Mockito.times(1)).recordOutbound(eq(71L), eq("user01"), eq(501L),
                eq("SD-20261104-0016"), eq(LocalDate.of(2026, 11, 4)), eq(7101L), eq(20L), eq(30L), eq(""),
                eq(900L), any());
        verify(recorder).lockStock(eq(71L), eq(501L), argThat(keys -> keys.size() == 1
                && Long.valueOf(900L).equals(keys.get(0).getLotId())));
        verify(dao, never()).insertDeliveryDetail(anyMap());
    }

    @Test
    void update_lotOrWarehouseChanged_isChange() throws Exception {
        followupStored();
        SalesDeliveryRequestVO payload = followupPayload();
        payload.getDetails().set(0, saved(601L, stockDetail(20L, "2", lot(950L, "2"))));
        SalesDeliveryDetailRequestVO moved = saved(602L, stockDetail(20L, "2", lot(901L, "2")));
        moved.setWarehouseId(31L);
        payload.getDetails().set(1, moved);

        service.updateDelivery(71L, "user01", 501L, payload);

        org.mockito.InOrder order = inOrder(recorder, dao, history);
        order.verify(recorder).reverseLot(71L, "user01", 7001L);
        order.verify(recorder).reverseLot(71L, "user01", 7002L);
        order.verify(dao).deleteDeliveryLotsByDetailIds(argThat(p -> Arrays.asList(601L, 602L).equals(p.get("detailIds"))));
        order.verify(dao).shiftDetailLineNos(anyMap());
        order.verify(dao).updateDeliveryDetail(argThat(p -> Long.valueOf(601L).equals(p.get("salesDeliveryDetailId"))));
        order.verify(dao).updateDetailStock(argThat(p -> Long.valueOf(601L).equals(p.get("salesDeliveryDetailId"))));
        order.verify(dao).insertDeliveryLot(argThat(p -> Long.valueOf(601L).equals(p.get("salesDeliveryDetailId"))
                && Long.valueOf(950L).equals(p.get("lotId"))));
        order.verify(recorder).recordOutbound(any(), any(), any(), any(), any(), eq(7101L), any(), eq(30L), any(),
                eq(950L), any());
        order.verify(dao).updateDeliveryDetail(argThat(p -> Long.valueOf(602L).equals(p.get("salesDeliveryDetailId"))));
        order.verify(dao).updateDetailStock(argThat(p -> Long.valueOf(602L).equals(p.get("salesDeliveryDetailId"))
                && Long.valueOf(31L).equals(p.get("warehouseId")) && p.get("processedAt") == null));
        order.verify(dao).insertDeliveryLot(argThat(p -> Long.valueOf(602L).equals(p.get("salesDeliveryDetailId"))
                && Long.valueOf(31L).equals(p.get("warehouseId"))));
        order.verify(recorder).recordOutbound(any(), any(), any(), any(), any(), eq(7102L), any(), eq(31L), any(),
                eq(901L), any());
        order.verify(history).recordUpdate(any(), any(), any(), any(), any(), any(), any());
        verify(dao).existsActiveWarehouse(argThat(p -> Long.valueOf(31L).equals(p.get("id"))));
    }

    @Test
    void update_locationChanged_isChange() throws Exception {
        followupStored();
        SalesDeliveryRequestVO payload = followupPayload();
        SalesDeliveryDetailRequestVO relocated = saved(601L, stockDetail(20L, "2", lot(900L, "2")));
        relocated.getLots().get(0).setLocationCode("B-01");
        payload.getDetails().set(0, relocated);

        service.updateDelivery(71L, "user01", 501L, payload);

        verify(recorder).reverseLot(71L, "user01", 7001L);
        verify(dao).insertDeliveryLot(argThat(p -> "B-01".equals(p.get("locationCode"))));
        verify(recorder, org.mockito.Mockito.times(1)).recordOutbound(any(), any(), any(), any(), any(), any(),
                any(), any(), eq("B-01"), eq(900L), any());
    }

    @Test
    void update_removedAppliedRow_reversedAndDeleted() throws Exception {
        followupStored();
        SalesDeliveryRequestVO payload = followupPayload();
        payload.setDetails(Arrays.asList(payload.getDetails().get(1), payload.getDetails().get(2)));

        service.updateDelivery(71L, "user01", 501L, payload);

        org.mockito.InOrder order = inOrder(recorder, dao);
        order.verify(recorder).lockStock(eq(71L), eq(501L), argThat(List::isEmpty));
        order.verify(recorder).reverseLot(71L, "user01", 7001L);
        order.verify(dao).deleteDeliveryLotsByDetailIds(argThat(p -> Arrays.asList(601L).equals(p.get("detailIds"))));
        order.verify(dao).deleteDeliveryDetailsByIds(argThat(p -> Arrays.asList(601L).equals(p.get("detailIds"))));
        order.verify(dao).shiftDetailLineNos(anyMap());
        order.verify(dao).updateDeliveryDetail(argThat(p -> Long.valueOf(602L).equals(p.get("salesDeliveryDetailId"))
                && Integer.valueOf(1).equals(p.get("lineNo"))));
        order.verify(dao).updateDeliveryDetail(argThat(p -> Long.valueOf(603L).equals(p.get("salesDeliveryDetailId"))
                && Integer.valueOf(2).equals(p.get("lineNo"))));
        verify(recorder, org.mockito.Mockito.times(1)).reverseLot(any(), any(), any());
        verifyNoOutbound();
    }

    @Test
    void update_addedRow_inserted_andPosted() throws Exception {
        followupStored();
        when(dao.insertDeliveryDetail(anyMap())).thenReturn(604L);
        SalesDeliveryRequestVO payload = followupPayload();
        List<SalesDeliveryDetailRequestVO> details = new java.util.ArrayList<SalesDeliveryDetailRequestVO>(
                payload.getDetails());
        details.add(stockDetail(20L, "1", lot(950L, "1")));
        payload.setDetails(details);

        service.updateDelivery(71L, "user01", 501L, payload);

        org.mockito.InOrder order = inOrder(recorder, dao);
        order.verify(recorder).lockStock(eq(71L), eq(501L), argThat(keys -> keys.size() == 1
                && Long.valueOf(950L).equals(keys.get(0).getLotId())));
        order.verify(dao).shiftDetailLineNos(anyMap());
        order.verify(dao).insertDeliveryDetail(argThat(p -> Integer.valueOf(4).equals(p.get("lineNo"))
                && "APPLIED".equals(p.get("stockStatus"))));
        order.verify(dao).insertDeliveryLot(argThat(p -> Long.valueOf(604L).equals(p.get("salesDeliveryDetailId"))));
        order.verify(recorder).recordOutbound(eq(71L), eq("user01"), eq(501L), any(), eq(LocalDate.of(2026, 11, 4)),
                eq(7101L), eq(20L), eq(30L), eq(""), eq(950L), any());
        verify(recorder, never()).reverseLot(any(), any(), any());
        verify(dao, never()).deleteDeliveryLotsByDetailIds(anyMap());
        verify(dao, org.mockito.Mockito.times(3)).updateDeliveryDetail(anyMap());
    }

    @Test
    void update_deliveryDtChanged_repostsUnprocessedApplied_keepsProcessed() throws Exception {
        followupStored();
        SalesDeliveryRequestVO payload = followupPayload();
        payload.setDeliveryDt(LocalDate.of(2026, 11, 5));

        service.updateDelivery(71L, "user01", 501L, payload);

        verify(recorder).reverseLot(71L, "user01", 7001L);
        verify(recorder, never()).reverseLot(71L, "user01", 7002L);
        verify(dao).deleteDeliveryLotsByDetailIds(argThat(p -> Arrays.asList(601L).equals(p.get("detailIds"))));
        verify(recorder).recordOutbound(eq(71L), eq("user01"), eq(501L), any(), eq(LocalDate.of(2026, 11, 5)),
                eq(7101L), eq(20L), eq(30L), eq(""), eq(900L), any());
        verify(recorder, org.mockito.Mockito.times(1)).recordOutbound(any(), any(), any(), any(), any(), any(),
                any(), any(), any(), any(), any());
        verify(dao, never()).updateDetailStock(argThat(p -> Long.valueOf(602L).equals(p.get("salesDeliveryDetailId"))));
        verify(dao).updateDeliveryHeader(argThat(p -> LocalDate.of(2026, 11, 5).equals(p.get("deliveryDt"))));
    }

    @Test
    @SuppressWarnings("unchecked")
    void update_keptLotsSeedUsed_forSameMaterialWarehouse() throws Exception {
        followupStored();
        SalesDeliveryRequestVO payload = followupPayload();
        payload.getDetails().set(1, saved(602L, stockDetail(20L, "3", lot(901L, "3"))));

        service.updateDelivery(71L, "user01", 501L, payload);

        ArgumentCaptor<List<egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotRequestVO>> seen =
                ArgumentCaptor.forClass(List.class);
        verify(recorder, org.mockito.Mockito.times(1)).hasEnough(eq(71L), eq(20L), eq(30L), seen.capture(), eq(501L));
        assertThat(seen.getValue()).extracting("lotId").containsExactly(900L, 901L);
        assertThat(seen.getValue()).extracting("qty").usingComparatorForType(BigDecimal::compareTo, BigDecimal.class)
                .containsExactly(new BigDecimal("2"), new BigDecimal("3"));
        verify(recorder).reverseLot(71L, "user01", 7002L);
        verify(recorder, never()).reverseLot(71L, "user01", 7001L);
    }

    @Test
    void update_keptLotsSeedUsed_shortageIs409_andNothingWritten() throws Exception {
        followupStored();
        when(recorder.hasEnough(any(), any(), any(), any(), any())).thenReturn(false);
        SalesDeliveryRequestVO payload = followupPayload();
        payload.getDetails().set(1, saved(602L, stockDetail(20L, "3", lot(901L, "3"))));

        assertStatus(HttpStatus.CONFLICT, () -> service.updateDelivery(71L, "user01", 501L, payload));

        verify(dao, never()).updateDeliveryHeader(anyMap());
        verify(recorder, never()).reverseLot(any(), any(), any());
        verify(dao, never()).updateDeliveryDetail(anyMap());
    }

    @Test
    void update_withoutDetailIds_behavesAsBefore() throws Exception {
        followupStored();
        when(dao.insertDeliveryDetail(anyMap())).thenReturn(611L, 612L, 613L);
        SalesDeliveryRequestVO payload = followupPayload();
        for (SalesDeliveryDetailRequestVO detail : payload.getDetails()) {
            detail.setSalesDeliveryDetailId(null);
        }

        service.updateDelivery(71L, "user01", 501L, payload);

        org.mockito.InOrder order = inOrder(recorder, dao);
        order.verify(recorder).reverseLot(71L, "user01", 7001L);
        order.verify(recorder).reverseLot(71L, "user01", 7002L);
        order.verify(dao).deleteDeliveryLots(anyMap());
        order.verify(dao).deleteDeliveryDetails(anyMap());
        verify(dao, org.mockito.Mockito.times(3)).insertDeliveryDetail(anyMap());
        verify(recorder, org.mockito.Mockito.times(2)).recordOutbound(any(), any(), any(), any(),
                eq(LocalDate.of(2026, 11, 4)), any(), any(), any(), any(), any(), any());
        verify(dao, never()).updateDeliveryDetail(anyMap());
        verify(dao, never()).shiftDetailLineNos(anyMap());
        verify(dao, never()).updateDetailStock(anyMap());
    }

    @Test
    void update_foreignOrDuplicateDetailId_400() throws Exception {
        followupStored();
        SalesDeliveryRequestVO foreign = followupPayload();
        foreign.getDetails().get(1).setSalesDeliveryDetailId(999L);
        SalesDeliveryRequestVO duplicate = followupPayload();
        duplicate.getDetails().get(2).setSalesDeliveryDetailId(601L);

        assertThatThrownBy(() -> service.updateDelivery(71L, "user01", 501L, foreign))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("2행 출하 상세가 올바르지 않습니다. 다시 조회해 주세요.");
        assertThatThrownBy(() -> service.updateDelivery(71L, "user01", 501L, duplicate))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("3행 출하 상세가 올바르지 않습니다.")
                .extracting(error -> ((ResponseStatusException) error).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);

        verify(recorder, never()).lockStock(any(), any(), any());
        verify(dao, never()).updateDeliveryHeader(anyMap());
        verify(dao, never()).updateDeliveryDetail(anyMap());
        verify(dao, never()).deleteDeliveryDetailsByIds(anyMap());
        verify(dao, never()).insertDeliveryDetail(anyMap());
    }

    @Test
    void update_sourceLinkChanged_treatedAsReplace() throws Exception {
        SalesDeliveryVO stored = storedOrderDelivery("2");
        SalesDeliveryDetailVO replaced = stored.getDetails().get(0);
        replaced.setSalesDeliveryDetailId(601L);
        replaced.setStockStatus("APPLIED");
        replaced.setWarehouseId(30L);
        SalesDeliveryDetailVO pending = storedDetail("2");
        pending.setSalesDeliveryDetailId(602L);
        pending.setSalesOrderDetailId(402L);
        pending.setSalesDeliveryPlanDetailId(902L);
        pending.setStockStatus("PENDING");
        stored.setDetails(Arrays.asList(replaced, pending));
        stubStoredDelivery(stored);
        when(dao.selectDeliveryLots(anyMap())).thenReturn(Collections.singletonList(lotRowQty(7001L, 601L, 900L, "2")));
        when(dao.lockSourceOrder(anyMap())).thenReturn(orderSnapshot());
        when(dao.selectSourcePlanDetail(anyMap())).thenAnswer(invocation -> {
            Map<String, Object> params = invocation.getArgument(0);
            SalesDeliverySourceOrderVO line = sourceLine("10", "10", "2");
            line.setSalesOrderDetailId((Long) params.get("salesOrderDetailId"));
            line.setSalesDeliveryPlanDetailId((Long) params.get("salesDeliveryPlanDetailId"));
            return line;
        });
        when(dao.updateDeliveryDetail(anyMap())).thenReturn(1);
        when(dao.updateDetailStock(anyMap())).thenReturn(1);
        when(dao.insertDeliveryDetail(anyMap())).thenReturn(605L);
        when(dao.insertDeliveryLot(anyMap())).thenReturn(7101L);
        SalesDeliveryDetailRequestVO swapped = orderDetail("2");
        swapped.setSalesDeliveryDetailId(601L);
        swapped.setSalesOrderDetailId(401L);
        swapped.setSalesDeliveryPlanDetailId(901L);
        swapped.setWarehouseId(30L);
        swapped.setLots(Arrays.asList(lot(900L, "2")));
        SalesDeliveryDetailRequestVO kept = orderDetail("2");
        kept.setSalesDeliveryDetailId(602L);
        kept.setSalesOrderDetailId(402L);
        kept.setSalesDeliveryPlanDetailId(902L);
        SalesDeliveryRequestVO payload = orderPayload("2");
        payload.setDetails(Arrays.asList(swapped, kept));

        service.updateDelivery(71L, "user01", 501L, payload);

        org.mockito.InOrder order = inOrder(recorder, dao);
        order.verify(recorder).reverseLot(71L, "user01", 7001L);
        order.verify(dao).deleteDeliveryLotsByDetailIds(argThat(p -> Arrays.asList(601L).equals(p.get("detailIds"))));
        order.verify(dao).deleteDeliveryDetailsByIds(argThat(p -> Arrays.asList(601L).equals(p.get("detailIds"))));
        order.verify(dao).shiftDetailLineNos(anyMap());
        order.verify(dao).insertDeliveryDetail(argThat(p -> Long.valueOf(901L).equals(p.get("salesDeliveryPlanDetailId"))
                && Integer.valueOf(1).equals(p.get("lineNo"))));
        order.verify(dao).updateDeliveryDetail(argThat(p -> Long.valueOf(602L).equals(p.get("salesDeliveryDetailId"))
                && Integer.valueOf(2).equals(p.get("lineNo"))));
        verify(dao, never()).updateDeliveryDetail(argThat(p -> Long.valueOf(601L).equals(p.get("salesDeliveryDetailId"))));
    }

    @Test
    void update_reorder_shiftsLineNosBeforeUpdates() throws Exception {
        followupStored();
        when(dao.insertDeliveryDetail(anyMap())).thenReturn(604L);
        SalesDeliveryRequestVO base = followupPayload();
        SalesDeliveryDetailRequestVO added = stockDetail(20L, "1", lot(950L, "1"));
        base.setDetails(Arrays.asList(base.getDetails().get(2), base.getDetails().get(0), added));

        service.updateDelivery(71L, "user01", 501L, base);

        org.mockito.InOrder order = inOrder(recorder, dao);
        order.verify(recorder).reverseLot(71L, "user01", 7002L);
        order.verify(dao).deleteDeliveryLotsByDetailIds(argThat(p -> Arrays.asList(602L).equals(p.get("detailIds"))));
        order.verify(dao).deleteDeliveryDetailsByIds(argThat(p -> Arrays.asList(602L).equals(p.get("detailIds"))));
        order.verify(dao).shiftDetailLineNos(argThat(p -> Long.valueOf(501L).equals(p.get("salesDeliveryId"))
                && Long.valueOf(71L).equals(p.get("tenantId"))));
        order.verify(dao).updateDeliveryDetail(argThat(p -> Long.valueOf(603L).equals(p.get("salesDeliveryDetailId"))
                && Integer.valueOf(1).equals(p.get("lineNo"))));
        order.verify(dao).updateDeliveryDetail(argThat(p -> Long.valueOf(601L).equals(p.get("salesDeliveryDetailId"))
                && Integer.valueOf(2).equals(p.get("lineNo"))));
        order.verify(dao).insertDeliveryDetail(argThat(p -> Integer.valueOf(3).equals(p.get("lineNo"))));
        verify(dao, org.mockito.Mockito.times(1)).shiftDetailLineNos(anyMap());
    }

    @Test
    void update_pendingRowMatched_staysPendingInPlace() throws Exception {
        followupStored();

        service.updateDelivery(71L, "user01", 501L, followupPayload());

        verify(dao).updateDeliveryDetail(argThat(p -> Long.valueOf(603L).equals(p.get("salesDeliveryDetailId"))
                && Integer.valueOf(3).equals(p.get("lineNo"))));
        verify(dao).updateDetailStock(argThat(p -> Long.valueOf(603L).equals(p.get("salesDeliveryDetailId"))
                && "PENDING".equals(p.get("stockStatus")) && p.get("warehouseId") == null
                && p.get("processedAt") == null));
        verify(dao, never()).insertDeliveryLot(anyMap());
        verify(dao, never()).deleteDeliveryLotsByDetailIds(anyMap());
        verify(recorder, never()).lockStock(any(), any(), any());
    }

    @Test
    void update_legacyNa_inPlace_noStock() throws Exception {
        SalesDeliveryDetailVO first = directStored(601L, "NA");
        SalesDeliveryDetailVO second = directStored(602L, "NA");
        stubStoredDelivery(storedDirectDelivery(first, second));
        when(dao.updateDeliveryDetail(anyMap())).thenReturn(1);
        when(dao.insertDeliveryDetail(anyMap())).thenReturn(604L);
        SalesDeliveryDetailRequestVO changed = saved(601L, stockDetail(20L, "3", lot(900L, "3")));
        SalesDeliveryRequestVO payload = stockPayload(changed, stockDetail(20L, "1"));
        payload.setAllowStockPending(Boolean.TRUE);

        service.updateDelivery(71L, "user01", 501L, payload);

        verifyNoInteractions(recorder);
        verify(dao).updateDeliveryDetail(argThat(p -> Long.valueOf(601L).equals(p.get("salesDeliveryDetailId"))
                && new BigDecimal("3").compareTo((BigDecimal) p.get("deliveryQty")) == 0));
        verify(dao, never()).updateDetailStock(anyMap());
        verify(dao).deleteDeliveryDetailsByIds(argThat(p -> Arrays.asList(602L).equals(p.get("detailIds"))));
        verify(dao).insertDeliveryDetail(argThat(p -> "NA".equals(p.get("stockStatus")) && p.get("warehouseId") == null
                && Integer.valueOf(2).equals(p.get("lineNo"))));
        verify(dao, never()).insertDeliveryLot(anyMap());
    }

    @Test
    void update_history_recordedLast_withStableIds() throws Exception {
        SalesDeliveryVO stored = followupStored();
        // 저장 후 재조회(getDelivery)는 저장 전 객체와 다른 인스턴스를 돌려준다(같은 스텁이면 이력 before/after가 같은 객체라 단언이 무의미).
        SalesDeliveryVO reloaded = storedDirectDelivery(directStored(601L, "APPLIED"), directStored(602L, "APPLIED"),
                directStored(603L, "PENDING"));
        when(dao.selectDelivery(anyMap())).thenReturn(stored, stored, reloaded);
        when(dao.selectDeliveryDetails(anyMap())).thenReturn(stored.getDetails(), stored.getDetails(),
                reloaded.getDetails());
        SalesDeliveryRequestVO payload = followupPayload();
        payload.setRemark("이력 확인");

        service.updateDelivery(71L, "user01", 501L, payload);

        ArgumentCaptor<Object> before = ArgumentCaptor.forClass(Object.class);
        ArgumentCaptor<Object> after = ArgumentCaptor.forClass(Object.class);
        org.mockito.InOrder order = inOrder(dao, history);
        order.verify(dao, org.mockito.Mockito.times(3)).updateDeliveryDetail(anyMap());
        order.verify(history).recordUpdate(eq(ChangeDoc.SALES_DELIVERY), eq(71L), eq("user01"), eq(501L),
                eq("SD-20261104-0016"), before.capture(), after.capture());
        org.mockito.Mockito.verifyNoMoreInteractions(history);
        assertThat(after.getValue()).isSameAs(reloaded).isNotSameAs(before.getValue());
        assertThat(((SalesDeliveryVO) before.getValue()).getDetails()).extracting("salesDeliveryDetailId")
                .containsExactly(601L, 602L, 603L);
        assertThat(((SalesDeliveryVO) after.getValue()).getDetails()).extracting("salesDeliveryDetailId")
                .containsExactly(601L, 602L, 603L);
        // ID 유지의 실제 근거: 세 행 모두 같은 ID로 제자리 UPDATE되고 새 행 INSERT·상세 삭제가 없다.
        for (Long id : Arrays.asList(601L, 602L, 603L)) {
            verify(dao).updateDeliveryDetail(argThat(p -> id.equals(p.get("salesDeliveryDetailId"))));
        }
        verify(dao, never()).insertDeliveryDetail(anyMap());
        verify(dao, never()).deleteDeliveryDetailsByIds(anyMap());
        verify(dao, never()).deleteDeliveryDetails(anyMap());
    }

    @Test
    void update_qtyChangedRow_inClosedPeriod_reverseFails400_andNothingRewritten() throws Exception {
        followupStored();
        ResponseStatusException closed = new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "재고마감(2026-11-30) 이전 일자는 입출고를 처리할 수 없습니다.");
        org.mockito.Mockito.doThrow(closed).when(recorder).reverseLot(any(), any(), any());
        SalesDeliveryRequestVO payload = followupPayload();
        payload.getDetails().set(0, saved(601L, stockDetail(20L, "3", lot(900L, "3"))));

        assertThatThrownBy(() -> service.updateDelivery(71L, "user01", 501L, payload))
                .isSameAs(closed)
                .extracting(error -> ((ResponseStatusException) error).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);

        verify(recorder).reverseLot(71L, "user01", 7001L);
        verify(dao, never()).deleteDeliveryLotsByDetailIds(anyMap());
        verify(dao, never()).updateDeliveryDetail(anyMap());
        verify(dao, never()).insertDeliveryLot(anyMap());
        verifyNoOutbound();
        verify(history, never()).recordUpdate(any(), any(), any(), any(), any(), any(), any());
    }

    /** 반영 2행(602는 재고 처리 전환 행) + 미처리 1행의 저장 납품. */
    private SalesDeliveryVO followupStored() throws Exception {
        SalesDeliveryDetailVO first = directStored(601L, "APPLIED");
        first.setLineNo(1);
        SalesDeliveryDetailVO processed = directStored(602L, "APPLIED");
        processed.setLineNo(2);
        processed.setStockProcessedAt(java.time.LocalDateTime.of(2026, 12, 1, 9, 0));
        processed.setStockProcessedBy("proc01");
        SalesDeliveryDetailVO pending = directStored(603L, "PENDING");
        pending.setLineNo(3);
        SalesDeliveryVO stored = storedDirectDelivery(first, processed, pending);
        stubStoredDelivery(stored);
        when(dao.selectDeliveryLots(anyMap())).thenReturn(Arrays.asList(lotRowQty(7001L, 601L, 900L, "2"),
                lotRowQty(7002L, 602L, 901L, "2")));
        when(dao.updateDeliveryDetail(anyMap())).thenReturn(1);
        when(dao.updateDetailStock(anyMap())).thenReturn(1);
        when(dao.insertDeliveryLot(anyMap())).thenReturn(7101L, 7102L);
        return stored;
    }

    /** 저장값을 그대로 복사한 요청(화면이 저장된 행에 상세 ID를 붙여 보낸다). 미처리 행이 있어 동의 플래그가 켜진다. */
    private SalesDeliveryRequestVO followupPayload() {
        SalesDeliveryDetailRequestVO pending = directDetail();
        pending.setLots(new java.util.ArrayList<egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotRequestVO>());
        SalesDeliveryRequestVO payload = stockPayload(
                saved(601L, stockDetail(20L, "2", lot(900L, "2"))),
                saved(602L, stockDetail(20L, "2", lot(901L, "2"))),
                saved(603L, pending));
        payload.setAllowStockPending(Boolean.TRUE);
        return payload;
    }

    private SalesDeliveryDetailRequestVO saved(long detailId, SalesDeliveryDetailRequestVO detail) {
        detail.setSalesDeliveryDetailId(detailId);
        return detail;
    }

    private egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotVO lotRowQty(long id, long detailId,
            long lotId, String qty) {
        egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotVO row = lotRow(id, detailId, lotId);
        row.setDeliveryQty(new BigDecimal(qty).setScale(2));
        return row;
    }

    private void verifyNoOutbound() throws Exception {
        verify(recorder, never()).recordOutbound(any(), any(), any(), any(), any(), any(), any(), any(), any(),
                any(), any());
    }

    private void stubReload() throws Exception {
        SalesDeliveryVO reloaded = new SalesDeliveryVO();
        reloaded.setCreatedBy("user01");
        when(dao.selectDelivery(anyMap())).thenReturn(reloaded);
        when(dao.selectDeliveryDetails(anyMap())).thenReturn(Collections.<SalesDeliveryDetailVO>emptyList());
    }

    private void stubStoredDelivery(SalesDeliveryVO stored) throws Exception {
        when(dao.lockDeliveryHeader(anyMap())).thenReturn(stored);
        when(dao.selectDelivery(anyMap())).thenReturn(stored);
        when(dao.selectDeliveryDetails(anyMap())).thenReturn(stored.getDetails());
        when(dao.updateDeliveryHeader(anyMap())).thenReturn(1);
        when(dao.existsActiveCustomer(anyMap())).thenReturn(true);
        when(dao.existsActiveMaterial(anyMap())).thenReturn(true);
        when(dao.existsActiveWarehouse(anyMap())).thenReturn(true);
    }

    private SalesDeliveryVO storedDirectDelivery(SalesDeliveryDetailVO... details) {
        SalesDeliveryVO delivery = new SalesDeliveryVO();
        delivery.setSalesDeliveryId(501L);
        delivery.setDeliveryNo("SD-20261104-0016");
        delivery.setDeliveryType("DIRECT");
        delivery.setCustomerId(10L);
        delivery.setDeliveryDt(LocalDate.of(2026, 11, 4));
        delivery.setDetails(new java.util.ArrayList<SalesDeliveryDetailVO>(Arrays.asList(details)));
        return delivery;
    }

    private SalesDeliveryDetailVO directStored(long detailId, String stockStatus) {
        SalesDeliveryDetailVO detail = new SalesDeliveryDetailVO();
        detail.setSalesDeliveryDetailId(detailId);
        detail.setMaterialId(20L);
        detail.setDeliveryQty(new BigDecimal("2.00"));
        detail.setUnitPrice(new BigDecimal("2.00"));
        detail.setStockStatus(stockStatus);
        detail.setWarehouseId("APPLIED".equals(stockStatus) ? Long.valueOf(30L) : null);
        return detail;
    }

    private egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotVO lotRow(long id, long detailId,
            long lotId) {
        egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotVO row =
                new egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotVO();
        row.setSalesDeliveryLotId(id);
        row.setSalesDeliveryDetailId(detailId);
        row.setLotId(lotId);
        row.setLocationCode("");
        row.setDeliveryQty(BigDecimal.ONE);
        return row;
    }

    private SalesDeliveryRequestVO stockPayload(SalesDeliveryDetailRequestVO... details) {
        SalesDeliveryRequestVO payload = directPayload();
        payload.setAllowStockPending(Boolean.FALSE);
        payload.setDetails(Arrays.asList(details));
        return payload;
    }

    private SalesDeliveryDetailRequestVO stockDetail(long materialId, String qty,
            egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotRequestVO... lots) {
        SalesDeliveryDetailRequestVO detail = directDetail();
        detail.setMaterialId(materialId);
        detail.setDeliveryQty(new BigDecimal(qty));
        detail.setWarehouseId(30L);
        detail.setLots(Arrays.asList(lots));
        return detail;
    }

    private egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotRequestVO lot(long lotId,
            String qty) {
        egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotRequestVO lot =
                new egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotRequestVO();
        lot.setLotId(lotId);
        lot.setQty(new BigDecimal(qty));
        return lot;
    }

    private egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStockProcessRequestVO processRequest(
            long detailId, egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotRequestVO... lots) {
        egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStockProcessRequestVO.Detail detail =
                new egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStockProcessRequestVO.Detail();
        detail.setSalesDeliveryDetailId(detailId);
        detail.setWarehouseId(30L);
        detail.setLots(Arrays.asList(lots));
        egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStockProcessRequestVO request =
                new egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryStockProcessRequestVO();
        request.setDetails(Collections.singletonList(detail));
        return request;
    }

    private void stubOrderAndLine(String orderQty, String lineQty, String deliveredQty) throws Exception {
        when(dao.lockSourceOrder(anyMap())).thenReturn(orderSnapshot());
        when(dao.selectSourcePlanDetail(anyMap())).thenReturn(sourceLine(orderQty, lineQty, deliveredQty));
    }

    private SalesDeliverySourceOrderHeaderVO orderSnapshot() {
        SalesDeliverySourceOrderHeaderVO order = new SalesDeliverySourceOrderHeaderVO();
        order.setSalesOrderId(300L);
        order.setCustomerId(10L);
        order.setStatus("수주등록");
        return order;
    }

    private SalesDeliverySourceOrderVO sourceLine(String orderQty, String plannedQty, String deliveredQty) {
        SalesDeliverySourceOrderVO line = new SalesDeliverySourceOrderVO();
        line.setSalesOrderId(300L);
        line.setSalesOrderDetailId(400L);
        line.setSalesDeliveryPlanDetailId(900L);
        line.setCustomerId(10L);
        line.setMaterialId(20L);
        line.setMaterialName("샘플품목");
        line.setMaterialCode("M-20");
        line.setPlanNo("DP-001");
        line.setOrderNo("SO-001");
        line.setPlanDt(java.time.LocalDate.of(2026, 11, 5));
        line.setOrderQty(new BigDecimal(orderQty));
        line.setShippedQty(new BigDecimal(deliveredQty));
        line.setPlannedQty(new BigDecimal(plannedQty));
        line.setDeliveredQty(new BigDecimal(deliveredQty));
        line.setRemainingQty(new BigDecimal(plannedQty).subtract(new BigDecimal(deliveredQty)));
        line.setUnitPrice(new BigDecimal("2"));
        return line;
    }

    private SalesDeliveryVO storedOrderDelivery(String quantity) {
        SalesDeliveryVO delivery = new SalesDeliveryVO();
        delivery.setSalesDeliveryId(501L);
        delivery.setDeliveryNo("SD-20261104-0016");
        delivery.setDeliveryType("ORDER");
        delivery.setCustomerId(10L);
        delivery.setSalesOrderId(300L);
        delivery.setDeliveryDt(LocalDate.of(2026, 11, 4));
        delivery.setDetails(Collections.singletonList(storedDetail(quantity)));
        return delivery;
    }

    private egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailVO storedDetail(String quantity) {
        egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailVO detail =
                new egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailVO();
        detail.setMaterialId(20L);
        detail.setSalesOrderId(300L);
        detail.setSalesOrderDetailId(400L);
        detail.setSalesDeliveryPlanDetailId(900L);
        detail.setDeliveryQty(new BigDecimal(quantity).setScale(2));
        return detail;
    }

    private SalesDeliveryRequestVO directPayload() {
        SalesDeliveryRequestVO payload = new SalesDeliveryRequestVO();
        payload.setDeliveryDt(LocalDate.of(2026, 11, 4));
        payload.setDeliveryType("DIRECT");
        payload.setCustomerId(10L);
        // 재고 연계 이전 테스트들은 LOT 배정 없이 저장하므로 재고 미처리 동의로 보낸다.
        payload.setAllowStockPending(Boolean.TRUE);
        payload.setDetails(Collections.singletonList(directDetail()));
        return payload;
    }

    private SalesDeliveryRequestVO orderPayload(String quantity) {
        SalesDeliveryRequestVO payload = directPayload();
        payload.setDeliveryType("ORDER");
        payload.setSalesOrderId(300L);
        payload.setDetails(Collections.singletonList(orderDetail(quantity)));
        return payload;
    }

    private SalesDeliveryDetailRequestVO directDetail() {
        SalesDeliveryDetailRequestVO detail = new SalesDeliveryDetailRequestVO();
        detail.setMaterialId(20L);
        detail.setDeliveryQty(new BigDecimal("2"));
        detail.setUnitPrice(new BigDecimal("2"));
        detail.setVatAmt(new BigDecimal("1"));
        return detail;
    }

    private SalesDeliveryDetailRequestVO orderDetail(String quantity) {
        SalesDeliveryDetailRequestVO detail = directDetail();
        detail.setSalesOrderDetailId(400L);
        detail.setSalesDeliveryPlanDetailId(900L);
        detail.setDeliveryQty(new BigDecimal(quantity));
        return detail;
    }

    private void assertStatus(HttpStatus status, org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatus())
                .isEqualTo(status);
    }
}
