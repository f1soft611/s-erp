package egovframework.let.sales.order.create.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collections;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;

import egovframework.let.sales.order.create.domain.model.SalesOrderCreateRequestVO;
import egovframework.let.sales.order.create.domain.model.SalesOrderDetailCreateRequestVO;
import egovframework.let.sales.order.create.domain.model.SalesOrderDetailVO;
import egovframework.let.sales.order.create.domain.model.SalesOrderVO;
import egovframework.let.sales.order.create.domain.repository.SalesOrderDAO;
import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.sales.shipment.deliveryplan.service.SalesDeliveryPlanService;
import egovframework.let.sales.shipment.deliveryplan.domain.model.SalesDeliveryPlanRequestVO;
import egovframework.let.system.policies.service.SystemPolicyService;

class SalesOrderServiceImplTest {

    @Mock
    private SalesOrderDAO salesOrderDAO;

    @Mock
    private IdSequenceService idSequenceService;

    @Mock
    private SalesDeliveryPlanService salesDeliveryPlanService;

    @Mock
    private SystemPolicyService systemPolicyService;

    @Mock
    private egovframework.let.co.master.itempartnerprice.service.ItemPriceLookupService priceLookupService;

    private SalesOrderServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        MockitoAnnotations.openMocks(this);
        service = new SalesOrderServiceImpl(salesOrderDAO, idSequenceService, salesDeliveryPlanService, systemPolicyService,
                org.mockito.Mockito.mock(egovframework.let.system.history.change.service.SystemChangeHistoryService.class),
                org.mockito.Mockito.mock(egovframework.let.sales.order.status.service.SalesLineStatusService.class),
                priceLookupService);
        when(systemPolicyService.getGridDecimals(71L)).thenReturn(Collections.singletonMap("SALES", rule(2, "HALF_UP")));
        when(salesDeliveryPlanService.getMode(71L)).thenReturn("MANUAL");
        when(salesDeliveryPlanService.lockModeForPlanCreation(71L)).thenReturn("MANUAL");
        when(salesOrderDAO.existsCustomer(anyMap())).thenReturn(true);
        when(salesOrderDAO.existsDestination(anyMap())).thenReturn(true);
        when(salesOrderDAO.existsMaterial(anyMap())).thenReturn(true);
        when(salesOrderDAO.existsCommonCode(anyMap())).thenReturn(true);
        when(salesOrderDAO.insertOrderHeader(anyMap())).thenReturn(300L);
        when(salesOrderDAO.insertOrderDetail(anyMap())).thenReturn(400L);
        when(salesOrderDAO.selectOrderForUpdate(anyMap())).thenReturn(storedOrder("수주등록"));
        when(salesOrderDAO.countDeliveryReferences(anyMap())).thenReturn(0);
        when(idSequenceService.nextValue("SALES_ORDER_NO", "71", "20261027"))
                .thenReturn(1L);
    }

    @Test
    void 매출단가가_있으면_조회된다() throws Exception {
        egovframework.let.co.master.itempartnerprice.domain.model.ItemPriceLookupVO found =
                new egovframework.let.co.master.itempartnerprice.domain.model.ItemPriceLookupVO();
        found.setUnitPrice(new BigDecimal("1250"));
        found.setCurrency("KRW");
        found.setTaxType("TAXABLE");
        found.setVatIncludedAt("N");
        found.setForeignUnitPrice(new BigDecimal("9.50"));
        when(priceLookupService.findPrice(71L, "매출", 20L, 10L, LocalDate.of(2026, 12, 8))).thenReturn(found);

        egovframework.let.sales.order.create.domain.model.SalesUnitPriceVO price =
                service.findDefaultUnitPrice(71L, 20L, 10L, LocalDate.of(2026, 12, 8));

        assertThat(price).isNotNull();
        assertThat(price.getUnitPrice()).isEqualByComparingTo("1250");
        assertThat(price.getCurrency()).isEqualTo("KRW");
        assertThat(price.getForeignUnitPrice()).isEqualByComparingTo("9.50");
        assertThat(price.getTaxType()).isEqualTo("TAXABLE");
        assertThat(price.getVatIncludedAt()).isEqualTo("N");
    }

    @Test
    void 없으면_null() throws Exception {
        when(priceLookupService.findPrice(71L, "매출", 20L, 10L, LocalDate.of(2026, 12, 8))).thenReturn(null);

        assertThat(service.findDefaultUnitPrice(71L, 20L, 10L, LocalDate.of(2026, 12, 8))).isNull();
    }

    @Test
    void 매입단가는_조회되지_않는다() throws Exception {
        service.findDefaultUnitPrice(71L, 20L, 10L, LocalDate.of(2026, 12, 8));

        verify(priceLookupService).findPrice(71L, "매출", 20L, 10L, LocalDate.of(2026, 12, 8));
        verify(priceLookupService, org.mockito.Mockito.never())
                .findPrice(org.mockito.ArgumentMatchers.anyLong(), eq("매입"), org.mockito.ArgumentMatchers.anyLong(),
                        org.mockito.ArgumentMatchers.anyLong(), org.mockito.ArgumentMatchers.any(LocalDate.class));
    }

    @Test
    void 기준일이_없으면_오늘로_조회한다() throws Exception {
        service.findDefaultUnitPrice(71L, 20L, 10L, null);

        verify(priceLookupService).findPrice(71L, "매출", 20L, 10L, LocalDate.now());
    }

    @Test
    void 품목이나_거래처가_없으면_400() throws Exception {
        assertThatThrownBy(() -> service.findDefaultUnitPrice(71L, null, 10L, null))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThatThrownBy(() -> service.findDefaultUnitPrice(71L, 20L, null, null))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        verifyNoInteractions(priceLookupService);
    }

    @Test
    void acceptsExactDecimalStringsInOrderRequest() throws Exception {
        ObjectMapper mapper = new ObjectMapper();
        SalesOrderDetailCreateRequestVO detail = mapper.readValue(
                "{\"orderQty\":\"1\",\"unitPrice\":\"1234567890123.100001\",\"vatAmt\":\"0.000001\"}",
                SalesOrderDetailCreateRequestVO.class);
        assertThat(detail.getUnitPrice()).isEqualByComparingTo("1234567890123.100001");
        assertThat(detail.getVatAmt()).isEqualByComparingTo("0.000001");
    }

    @Test
    void rejectsStaleDecimalPolicyBeforePersisting() throws Exception {
        ObjectMapper mapper = new ObjectMapper().findAndRegisterModules()
                .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
        ObjectNode json = mapper.valueToTree(validPayload());
        json.set("decimalPolicy", mapper.readTree("{\"places\":3,\"rounding\":\"DOWN\"}"));
        SalesOrderCreateRequestVO payload = mapper.treeToValue(json, SalesOrderCreateRequestVO.class);
        assertThatThrownBy(() -> service.createOrder(71L, "user01", payload))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatus()).isEqualTo(HttpStatus.CONFLICT);
        verify(salesOrderDAO, org.mockito.Mockito.never()).insertOrderHeader(anyMap());
    }

    @Test
    void rejectsMismatchedColumnContractBeforePersisting() throws Exception {
        ObjectMapper mapper = new ObjectMapper().findAndRegisterModules()
                .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
        ObjectNode json = mapper.valueToTree(validPayload());
        json.set("decimalColumns", mapper.readTree("{\"unitPrice\":{\"type\":\"decimal\",\"places\":6}}"));
        SalesOrderCreateRequestVO payload = mapper.treeToValue(json, SalesOrderCreateRequestVO.class);
        assertThatThrownBy(() -> service.createOrder(71L, "user01", payload))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatus()).isEqualTo(HttpStatus.CONFLICT);
        verify(salesOrderDAO, org.mockito.Mockito.never()).insertOrderHeader(anyMap());
    }

    @Test
    void appliesTypedPolicyWithoutRoundingTheEnteredPriceFirst() throws Exception {
        Map<String, Object> typed = new java.util.HashMap<>();
        typed.put("number", rule(3, "HALF_UP"));
        typed.put("decimal", rule(3, "DOWN"));
        typed.put("currency", rule(3, "HALF_UP"));
        when(systemPolicyService.getGridDecimals(71L)).thenReturn(Collections.singletonMap("SALES", typed));
        SalesOrderCreateRequestVO payload = validPayload();
        payload.getDetails().get(0).setOrderQty(new BigDecimal("1.234"));
        payload.getDetails().get(0).setUnitPrice(new BigDecimal("1.235"));
        payload.getDetails().get(0).setVatAmt(null);

        SalesOrderVO saved = service.createOrder(71L, "user01", payload);

        assertThat(saved.getDetails().get(0).getUnitPrice()).isEqualByComparingTo("1.235");
        assertThat(saved.getDetails().get(0).getSupplyAmt()).isEqualByComparingTo("1.524");
        assertThat(saved.getDetails().get(0).getVatAmt()).isEqualByComparingTo("0.152");
        assertThat(saved.getTotalAmt()).isEqualByComparingTo("1.676");
    }

    @Test
    void appliesCurrencyPolicyToCalculatedAmountsAndDecimalPolicyToPrice() throws Exception {
        Map<String, Object> typed = new java.util.HashMap<>();
        typed.put("number", rule(3, "HALF_UP"));
        typed.put("decimal", rule(3, "DOWN"));
        typed.put("currency", rule(2, "HALF_UP"));
        when(systemPolicyService.getGridDecimals(71L)).thenReturn(Collections.singletonMap("SALES", typed));
        SalesOrderCreateRequestVO payload = validPayload();
        payload.getDetails().get(0).setOrderQty(new BigDecimal("1.234"));
        payload.getDetails().get(0).setUnitPrice(new BigDecimal("1.235"));
        payload.getDetails().get(0).setVatAmt(null);

        SalesOrderVO saved = service.createOrder(71L, "user01", payload);

        assertThat(saved.getDetails().get(0).getUnitPrice()).isEqualByComparingTo("1.235");
        assertThat(saved.getDetails().get(0).getSupplyAmt()).isEqualByComparingTo("1.52");
        assertThat(saved.getDetails().get(0).getVatAmt()).isEqualByComparingTo("0.15");
        assertThat(saved.getTotalAmt()).isEqualByComparingTo("1.67");
    }

    @Test
    void rejectsStaleCurrencyPolicyBeforePersisting() throws Exception {
        Map<String, Object> typed = new java.util.HashMap<>();
        typed.put("number", rule(0, "HALF_UP"));
        typed.put("decimal", rule(3, "DOWN"));
        typed.put("currency", rule(2, "HALF_UP"));
        when(systemPolicyService.getGridDecimals(71L)).thenReturn(Collections.singletonMap("SALES", typed));
        ObjectMapper mapper = new ObjectMapper().findAndRegisterModules();
        ObjectNode json = mapper.valueToTree(validPayload());
        json.set("decimalPolicy", mapper.readTree("{\"number\":{\"places\":0,\"rounding\":\"HALF_UP\"},"
                + "\"decimal\":{\"places\":3,\"rounding\":\"DOWN\"},"
                + "\"currency\":{\"places\":3,\"rounding\":\"HALF_UP\"}}"));
        SalesOrderCreateRequestVO payload = mapper.treeToValue(json, SalesOrderCreateRequestVO.class);
        assertThatThrownBy(() -> service.createOrder(71L, "user01", payload))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatus()).isEqualTo(HttpStatus.CONFLICT);
        verify(salesOrderDAO, org.mockito.Mockito.never()).insertOrderHeader(anyMap());
    }

    @Test
    void rejectsInputsBeyondTheirTypePolicyRatherThanChangingThem() throws Exception {
        Map<String, Object> typed = new java.util.HashMap<>();
        typed.put("number", rule(0, "HALF_UP"));
        typed.put("decimal", rule(3, "HALF_UP"));
        typed.put("currency", rule(3, "HALF_UP"));
        when(systemPolicyService.getGridDecimals(71L)).thenReturn(Collections.singletonMap("SALES", typed));
        SalesOrderCreateRequestVO payload = validPayload();
        payload.getDetails().get(0).setOrderQty(new BigDecimal("1.5"));
        assertThatThrownBy(() -> service.createOrder(71L, "user01", payload))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("주문수량");
        verify(salesOrderDAO, org.mockito.Mockito.never()).insertOrderHeader(anyMap());
    }

    private static Map<String, Object> rule(int places, String rounding) {
        Map<String, Object> result = new java.util.HashMap<>();
        result.put("places", places);
        result.put("rounding", rounding);
        return result;
    }

    @Test
    void requiresDestinationAndBillingCustomer() throws Exception {
        SalesOrderCreateRequestVO payload = validPayload();
        payload.setSalesDestinationId(null);
        assertThatThrownBy(() -> service.createOrder(71L, "user01", payload))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("납품처");
        payload.setSalesDestinationId(90L);
        payload.setBillingCustomerId(null);
        assertThatThrownBy(() -> service.createOrder(71L, "user01", payload))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("매출처");
    }

    @Test
    void rejectsDestinationBelongingToAnotherCustomer() throws Exception {
        when(salesOrderDAO.existsDestination(anyMap())).thenReturn(false);
        assertThatThrownBy(() -> service.createOrder(71L, "user01", validPayload()))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("납품처");
    }

    @Test
    void generatesTenantAndDateScopedNumberAndRecalculatesAmountsBeforePersistence() throws Exception {
        SalesOrderCreateRequestVO payload = validPayload();
        payload.getDetails().get(0).setOrderQty(new BigDecimal("1.25"));
        payload.getDetails().get(0).setUnitPrice(new BigDecimal("1.11"));
        payload.getDetails().get(0).setVatAmt(null);

        SalesOrderVO saved = service.createOrder(71L, "user01", payload);

        assertThat(saved.getOrderNo()).isEqualTo("SO-20261027-0001");
        assertThat(saved.getDetails()).hasSize(1);
        assertThat(saved.getDetails().get(0).getLineNo()).isEqualTo(1);
        assertThat(saved.getDetails().get(0).getSupplyAmt())
                .isEqualByComparingTo("1.39");
        assertThat(saved.getDetails().get(0).getVatAmt())
                .isEqualByComparingTo("0.14");
        assertThat(saved.getDetails().get(0).getTotalAmt())
                .isEqualByComparingTo("1.53");
        assertThat(saved.getTotalAmt()).isEqualByComparingTo("1.53");

        ArgumentCaptor<Map<String, Object>> headerParams =
                ArgumentCaptor.forClass(Map.class);
        verify(salesOrderDAO).insertOrderHeader(headerParams.capture());
        assertThat(headerParams.getValue()).containsEntry("tenantId", 71L)
                .containsEntry("createdBy", "user01")
                .containsEntry("orderNo", "SO-20261027-0001")
                .containsEntry("status", "수주등록")
                .containsEntry("totalAmt", new BigDecimal("1.53"));

        ArgumentCaptor<Map<String, Object>> detailParams =
                ArgumentCaptor.forClass(Map.class);
        verify(salesOrderDAO).insertOrderDetail(detailParams.capture());
        assertThat(detailParams.getValue()).containsEntry("tenantId", 71L)
                .containsEntry("salesOrderId", 300L)
                .containsEntry("lineNo", 1)
                .containsEntry("materialId", 20L)
                .containsEntry("shippedQty", new BigDecimal("0.00"))
                .containsEntry("lineStatus", "대기")
                .containsEntry("supplyAmt", new BigDecimal("1.39"))
                .containsEntry("vatAmt", new BigDecimal("0.14"))
                .containsEntry("totalAmt", new BigDecimal("1.53"));
        verify(idSequenceService).nextValue(
                "SALES_ORDER_NO", "71", "20261027");
    }

    @Test
    void createLocksTenantPlanModeBeforeInsertingTheOrderAndIgnoresUnlockedMode() throws Exception {
        when(salesDeliveryPlanService.getMode(71L)).thenReturn("AUTO");

        service.createOrder(71L, "user01", validPayload());

        org.mockito.InOrder order = org.mockito.Mockito.inOrder(salesDeliveryPlanService, salesOrderDAO);
        order.verify(salesDeliveryPlanService).lockModeForPlanCreation(71L);
        order.verify(salesOrderDAO).insertOrderHeader(anyMap());
        verify(salesDeliveryPlanService, org.mockito.Mockito.never()).getMode(71L);
        verify(salesDeliveryPlanService, org.mockito.Mockito.never())
                .createAutomaticPlan(org.mockito.ArgumentMatchers.anyLong(),
                        org.mockito.ArgumentMatchers.anyString(), org.mockito.ArgumentMatchers.any());
    }

    @Test
    void createsAutomaticPlanWithOrderDetailDatesFallingBackToHeaderDate() throws Exception {
        when(salesDeliveryPlanService.lockModeForPlanCreation(71L)).thenReturn("AUTO");
        SalesOrderCreateRequestVO payload = validPayload();
        payload.setDeliveryDt(LocalDate.of(2026, 11, 5));
        payload.getDetails().get(0).setDeliveryDt(null);
        when(salesOrderDAO.insertOrderDetail(anyMap())).thenReturn(401L);

        service.createOrder(71L, "user01", payload);

        ArgumentCaptor<SalesDeliveryPlanRequestVO> request =
                ArgumentCaptor.forClass(SalesDeliveryPlanRequestVO.class);
        org.mockito.Mockito.verify(salesDeliveryPlanService)
                .createAutomaticPlan(org.mockito.ArgumentMatchers.eq(71L),
                        org.mockito.ArgumentMatchers.eq("user01"), request.capture());
        assertThat(request.getValue().getDetails()).hasSize(1);
        assertThat(request.getValue().getDetails().get(0).getSalesOrderId()).isEqualTo(300L);
        assertThat(request.getValue().getDetails().get(0).getSalesOrderDetailId()).isEqualTo(401L);
        assertThat(request.getValue().getDetails().get(0).getPlanDt())
                .isEqualTo(LocalDate.of(2026, 11, 5));
    }

    @Test
    void assignsTheSameSourceOrderToEveryAutomaticPlanDetail() throws Exception {
        when(salesDeliveryPlanService.lockModeForPlanCreation(71L)).thenReturn("AUTO");
        when(salesOrderDAO.existsMaterial(argThat(params ->
                Long.valueOf(21L).equals(params.get("id"))))).thenReturn(true);
        when(salesOrderDAO.insertOrderDetail(anyMap())).thenReturn(401L, 402L);
        SalesOrderCreateRequestVO payload = validPayload();
        payload.setDetails(Arrays.asList(payload.getDetails().get(0), detail(21L, "1", "3", "0.30")));

        service.createOrder(71L, "user01", payload);

        ArgumentCaptor<SalesDeliveryPlanRequestVO> request =
                ArgumentCaptor.forClass(SalesDeliveryPlanRequestVO.class);
        org.mockito.Mockito.verify(salesDeliveryPlanService)
                .createAutomaticPlan(org.mockito.ArgumentMatchers.eq(71L),
                        org.mockito.ArgumentMatchers.eq("user01"), request.capture());
        assertThat(request.getValue().getDetails()).extracting("salesOrderId")
                .containsExactly(300L, 300L);
        assertThat(request.getValue().getDetails()).extracting("salesOrderDetailId")
                .containsExactly(401L, 402L);
    }

    @Test
    void preservesAnExplicitVatAmountAndAssignsLineNumbersInRequestOrder() throws Exception {
        SalesOrderCreateRequestVO payload = validPayload();
        SalesOrderDetailCreateRequestVO secondLine = detail(21L, "2", "3", "0.17");
        when(salesOrderDAO.existsMaterial(argThat(params ->
                Long.valueOf(21L).equals(params.get("id"))))).thenReturn(true);
        when(salesOrderDAO.insertOrderDetail(anyMap()))
                .thenReturn(400L, 401L);
        payload.setDetails(Arrays.asList(payload.getDetails().get(0), secondLine));

        SalesOrderVO saved = service.createOrder(71L, "user01", payload);

        assertThat(saved.getDetails()).extracting("lineNo").containsExactly(1, 2);
        assertThat(saved.getDetails().get(1).getVatAmt())
                .isEqualByComparingTo("0.17");
        assertThat(saved.getTotalAmt()).isEqualByComparingTo("11.17");
    }

    @Test
    void rejectsAnEmptyOrderBeforeGeneratingANumberOrWritingRows() {
        SalesOrderCreateRequestVO payload = validPayload();
        payload.setDetails(Collections.emptyList());

        assertThatThrownBy(() -> service.createOrder(71L, "user01", payload))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        verifyNoInteractions(idSequenceService);
        verifyNoInteractions(salesOrderDAO);
    }

    @Test
    void rejectsCustomerOutsideAuthenticatedTenantBeforeGeneratingANumber() throws Exception {
        when(salesOrderDAO.existsCustomer(argThat(params ->
                Long.valueOf(10L).equals(params.get("id"))))).thenReturn(false);

        assertThatThrownBy(() -> service.createOrder(71L, "user01", validPayload()))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatus())
                .isEqualTo(HttpStatus.NOT_FOUND);

        verifyNoInteractions(idSequenceService);
    }

    @Test
    void rejectsAnOrderNumberThatCannotFitTheSchema() throws Exception {
        when(idSequenceService.nextValue(
                "SALES_ORDER_NO", "71", "20261027"))
                .thenReturn(Long.MAX_VALUE);

        assertThatThrownBy(() -> service.createOrder(71L, "user01", validPayload()))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatus())
                .isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);

        verify(salesOrderDAO, org.mockito.Mockito.times(2)).existsCustomer(anyMap());
        verify(salesOrderDAO).existsMaterial(anyMap());
        verify(salesOrderDAO, org.mockito.Mockito.never())
                .insertOrderHeader(anyMap());
    }

    @Test
    void loadsTenantScopedOrderWithDetailsInLineOrder() throws Exception {
        SalesOrderVO stored = storedOrder("수주등록");
        SalesOrderDetailVO line = new SalesOrderDetailVO();
        line.setLineNo(1);
        line.setMaterialCode("M-20");
        when(salesOrderDAO.selectOrder(anyMap())).thenReturn(stored);
        when(salesOrderDAO.selectOrderDetails(anyMap()))
                .thenReturn(Collections.singletonList(line));

        SalesOrderVO loaded = service.getOrder(71L, "user01", 300L);

        assertThat(loaded.getOrderNo()).isEqualTo("SO-20261027-0001");
        assertThat(loaded.getDetails()).extracting("materialCode").containsExactly("M-20");
        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(salesOrderDAO).selectOrder(params.capture());
        assertThat(params.getValue()).containsEntry("tenantId", 71L)
                .containsEntry("salesOrderId", 300L);
    }

    @Test
    void marksOrderAsWrittenByTheAuthenticatedUserOnlyWhenCreatorMatches() throws Exception {
        SalesOrderVO mine = storedOrder("수주등록");
        mine.setCreatedBy("user01");
        when(salesOrderDAO.selectOrder(anyMap())).thenReturn(mine);
        when(salesOrderDAO.selectOrderDetails(anyMap())).thenReturn(Collections.emptyList());

        assertThat(service.getOrder(71L, "user01", 300L).getWriter()).isTrue();

        SalesOrderVO others = storedOrder("수주등록");
        others.setCreatedBy("user02");
        when(salesOrderDAO.selectOrder(anyMap())).thenReturn(others);

        assertThat(service.getOrder(71L, "user01", 300L).getWriter()).isFalse();
    }

    @Test
    void rejectsMissingOrDeletedOrderWithNotFound() throws Exception {
        when(salesOrderDAO.selectOrder(anyMap())).thenReturn(null);

        assertThatThrownBy(() -> service.getOrder(71L, "user01", 300L))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatus())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void updatesHeaderAndInsertsMissingDetailsWithoutRenumberingTheOrder() throws Exception {
        when(salesOrderDAO.selectOrder(anyMap())).thenReturn(storedOrder("수주등록"));
        when(salesOrderDAO.countShippedDetails(anyMap())).thenReturn(0);
        when(salesOrderDAO.updateOrderHeader(anyMap())).thenReturn(1);
        when(salesOrderDAO.selectOrderDetails(anyMap())).thenReturn(Collections.emptyList());

        SalesOrderVO updated = service.updateOrder(71L, "user02", 300L, validPayload());

        assertThat(updated.getSalesOrderId()).isEqualTo(300L);
        ArgumentCaptor<Map<String, Object>> headerParams = ArgumentCaptor.forClass(Map.class);
        verify(salesOrderDAO).updateOrderHeader(headerParams.capture());
        assertThat(headerParams.getValue()).containsEntry("tenantId", 71L)
                .containsEntry("salesOrderId", 300L)
                .containsEntry("customerId", 10L)
                .containsEntry("updatedBy", "user02")
                .containsEntry("totalAmt", new BigDecimal("5.00"))
                .doesNotContainKey("orderNo");
        org.mockito.InOrder inOrder = org.mockito.Mockito.inOrder(salesOrderDAO);
        inOrder.verify(salesOrderDAO).updateOrderHeader(anyMap());
        inOrder.verify(salesOrderDAO).insertOrderDetail(argThat(params ->
                Integer.valueOf(1).equals(params.get("lineNo"))
                        && Long.valueOf(300L).equals(params.get("salesOrderId"))));
        verifyNoInteractions(idSequenceService);
    }

    @Test
    void preservesExistingDetailIdentityWhenUpdatingTheSameLine() throws Exception {
        SalesOrderDetailVO existing = new SalesOrderDetailVO();
        existing.setSalesOrderDetailId(401L);
        existing.setSalesOrderId(300L);
        existing.setTenantId(71L);
        existing.setLineNo(1);
        existing.setMaterialId(20L);
        existing.setOrderQty(new BigDecimal("2.00"));
        existing.setShippedQty(new BigDecimal("0.00"));
        when(salesOrderDAO.selectOrder(anyMap())).thenReturn(storedOrder("수주등록"));
        when(salesOrderDAO.selectOrderDetails(anyMap()))
                .thenReturn(Collections.singletonList(existing), Collections.singletonList(existing));
        when(salesOrderDAO.updateOrderHeader(anyMap())).thenReturn(1);
        when(salesOrderDAO.updateOrderDetail(anyMap())).thenReturn(1);

        service.updateOrder(71L, "user02", 300L, validPayload());

        verify(salesOrderDAO, org.mockito.Mockito.never()).insertOrderDetail(anyMap());
        ArgumentCaptor<Map<String, Object>> detailParams = ArgumentCaptor.forClass(Map.class);
        verify(salesOrderDAO).updateOrderDetail(detailParams.capture());
        assertThat(detailParams.getValue()).containsEntry("salesOrderDetailId", 401L)
                .containsEntry("lineNo", 1)
                .containsEntry("materialId", 20L);
    }

    @Test
    void synchronizesAutomaticPlanAfterUpdatingOrderDetails() throws Exception {
        SalesOrderDetailVO existing = new SalesOrderDetailVO();
        existing.setSalesOrderDetailId(401L);
        existing.setSalesOrderId(300L);
        existing.setTenantId(71L);
        existing.setLineNo(1);
        existing.setMaterialId(20L);
        existing.setOrderQty(new BigDecimal("2.00"));
        existing.setShippedQty(new BigDecimal("0.00"));
        when(salesDeliveryPlanService.getMode(71L)).thenReturn("AUTO");
        when(salesOrderDAO.selectOrder(anyMap())).thenReturn(storedOrder("수주등록"));
        when(salesOrderDAO.selectOrderDetails(anyMap()))
                .thenReturn(Collections.singletonList(existing), Collections.singletonList(existing));
        when(salesOrderDAO.updateOrderHeader(anyMap())).thenReturn(1);
        when(salesOrderDAO.updateOrderDetail(anyMap())).thenReturn(1);

        service.updateOrder(71L, "user02", 300L, validPayload());

        org.mockito.Mockito.verify(salesDeliveryPlanService).synchronizeAutomaticPlan(
                org.mockito.ArgumentMatchers.eq(71L), org.mockito.ArgumentMatchers.eq("user02"),
                org.mockito.ArgumentMatchers.eq(300L),
                org.mockito.ArgumentMatchers.eq(Collections.singletonList(401L)));
    }

    @Test
    void rejectsAutoOrderQuantityBelowExistingPlanBeforeUpdatingOrder() throws Exception {
        when(salesDeliveryPlanService.getMode(71L)).thenReturn("AUTO");
        when(salesDeliveryPlanService.getOverDeliveryPolicy(71L)).thenReturn("BLOCK");
        when(salesOrderDAO.selectOrder(anyMap())).thenReturn(storedOrder("수주등록"));
        SalesOrderDetailVO existing = new SalesOrderDetailVO();
        existing.setSalesOrderDetailId(401L);
        existing.setSalesOrderId(300L);
        existing.setTenantId(71L);
        existing.setLineNo(1);
        existing.setMaterialId(20L);
        existing.setOrderQty(new BigDecimal("3.00"));
        existing.setShippedQty(BigDecimal.ZERO);
        when(salesOrderDAO.selectOrderDetails(anyMap()))
                .thenReturn(Collections.singletonList(existing));
        when(salesOrderDAO.sumPlannedQty(anyMap())).thenReturn(new BigDecimal("2.50"));

        assertThatThrownBy(() -> service.updateOrder(71L, "user02", 300L, validPayload()))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatus())
                .isEqualTo(HttpStatus.CONFLICT);

        verify(salesOrderDAO).sumPlannedQty(anyMap());
        verify(salesOrderDAO, org.mockito.Mockito.never()).updateOrderHeader(anyMap());
        verify(salesOrderDAO, org.mockito.Mockito.never()).updateOrderDetail(anyMap());
    }

    @Test
    void rejectsReducingOrderQuantityBelowShippedQuantity() throws Exception {
        when(salesOrderDAO.selectOrder(anyMap())).thenReturn(storedOrder("수주등록"));
        SalesOrderDetailVO existing = new SalesOrderDetailVO();
        existing.setSalesOrderDetailId(401L);
        existing.setLineNo(1);
        existing.setMaterialId(20L);
        existing.setOrderQty(new BigDecimal("3.00"));
        existing.setShippedQty(new BigDecimal("2.50"));
        when(salesOrderDAO.selectOrderDetails(anyMap())).thenReturn(Collections.singletonList(existing));

        assertThatThrownBy(() -> service.updateOrder(71L, "user02", 300L, validPayload()))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatus())
                .isEqualTo(HttpStatus.CONFLICT);
        verify(salesOrderDAO, org.mockito.Mockito.never()).updateOrderHeader(anyMap());
        verify(salesOrderDAO, org.mockito.Mockito.never()).updateOrderHeader(anyMap());
    }

    @Test
    void warnAllowsUnrelatedAutoOrderEditWithoutInflatingBaselineOrChangingReferences() throws Exception {
        when(salesDeliveryPlanService.getMode(71L)).thenReturn("AUTO");
        when(salesDeliveryPlanService.getOverDeliveryPolicy(71L)).thenReturn("WARN");
        SalesOrderDetailVO existing = new SalesOrderDetailVO();
        existing.setSalesOrderDetailId(401L);
        existing.setLineNo(1);
        existing.setMaterialId(20L);
        existing.setOrderQty(new BigDecimal("2.00"));
        existing.setShippedQty(new BigDecimal("3.00"));
        when(salesOrderDAO.selectOrderDetails(anyMap())).thenReturn(Collections.singletonList(existing));
        when(salesOrderDAO.selectOrder(anyMap())).thenReturn(storedOrder("수주등록"));
        when(salesOrderDAO.updateOrderHeader(anyMap())).thenReturn(1);
        when(salesOrderDAO.updateOrderDetail(anyMap())).thenReturn(1);
        when(salesOrderDAO.countOrderDeliveryReferences(anyMap())).thenReturn(1);
        SalesOrderCreateRequestVO payload = validPayload();
        payload.setRemark("비고 수정");

        service.updateOrder(71L, "user02", 300L, payload);

        verify(salesOrderDAO).updateOrderDetail(argThat(params ->
                Long.valueOf(401L).equals(params.get("salesOrderDetailId"))
                        && new BigDecimal("2.00").equals(params.get("orderQty"))
                        && !params.containsKey("shippedQty")));
        verify(salesDeliveryPlanService).synchronizeAutomaticPlan(
                71L, "user02", 300L, Collections.singletonList(401L));
    }

    @Test
    void softDeletesOnlyEditableOrders() throws Exception {
        when(salesOrderDAO.selectOrder(anyMap())).thenReturn(storedOrder("수주등록"));
        when(salesOrderDAO.countShippedDetails(anyMap())).thenReturn(0);
        when(salesOrderDAO.softDeleteOrderHeader(anyMap())).thenReturn(1);

        service.deleteOrder(71L, "user02", 300L);

        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(salesOrderDAO).softDeleteOrderHeader(params.capture());
        assertThat(params.getValue()).containsEntry("tenantId", 71L)
                .containsEntry("salesOrderId", 300L)
                .containsEntry("updatedBy", "user02");

        when(salesOrderDAO.selectOrderForUpdate(anyMap())).thenReturn(storedOrder("출하완료"));
        assertThatThrownBy(() -> service.deleteOrder(71L, "user02", 300L))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatus())
                .isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    void locksOrderAndRejectsDeletingAReferencedDetail() throws Exception {
        SalesOrderDetailVO first = new SalesOrderDetailVO();
        first.setSalesOrderDetailId(401L);
        first.setLineNo(1);
        first.setMaterialId(20L);
        first.setOrderQty(new BigDecimal("2.00"));
        first.setShippedQty(new BigDecimal("0.00"));
        SalesOrderDetailVO second = new SalesOrderDetailVO();
        second.setSalesOrderDetailId(402L);
        second.setLineNo(2);
        second.setMaterialId(21L);
        second.setOrderQty(new BigDecimal("2.00"));
        second.setShippedQty(new BigDecimal("0.00"));
        when(salesOrderDAO.selectOrderDetails(anyMap())).thenReturn(Arrays.asList(first, second));
        when(salesOrderDAO.countOrderDetailReferences(argThat(params ->
                Long.valueOf(402L).equals(params.get("salesOrderDetailId"))))).thenReturn(1);

        assertThatThrownBy(() -> service.updateOrder(71L, "user02", 300L, validPayload()))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatus())
                .isEqualTo(HttpStatus.CONFLICT);

        org.mockito.InOrder inOrder = org.mockito.Mockito.inOrder(salesOrderDAO);
        inOrder.verify(salesOrderDAO).selectOrderForUpdate(anyMap());
        inOrder.verify(salesOrderDAO).selectOrderDetails(anyMap());
        verify(salesOrderDAO, org.mockito.Mockito.never()).updateOrderHeader(anyMap());
    }

    @Test
    void rejectsDeletingOrderWithDeliveryHistoryAfterLockingIt() throws Exception {
        when(salesOrderDAO.countDeliveryReferences(anyMap())).thenReturn(1);

        assertThatThrownBy(() -> service.deleteOrder(71L, "user02", 300L))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatus())
                .isEqualTo(HttpStatus.CONFLICT);

        verify(salesOrderDAO).selectOrderForUpdate(anyMap());
        verify(salesOrderDAO, org.mockito.Mockito.never()).softDeleteOrderHeader(anyMap());
    }

    private SalesOrderVO storedOrder(String status) {
        SalesOrderVO order = new SalesOrderVO();
        order.setSalesOrderId(300L);
        order.setTenantId(71L);
        order.setOrderNo("SO-20261027-0001");
        order.setOrderDt(LocalDate.of(2026, 10, 27));
        order.setCustomerId(10L);
        order.setStatus(status);
        return order;
    }

    private SalesOrderCreateRequestVO validPayload() {
        SalesOrderCreateRequestVO payload = new SalesOrderCreateRequestVO();
        payload.setOrderDt(LocalDate.of(2026, 10, 27));
        payload.setCustomerId(10L);
        payload.setSalesDestinationId(90L);
        payload.setBillingCustomerId(11L);
        payload.setReceiptMethod("EMAIL");
        payload.setOrderType("NORMAL");
        payload.setDetails(Collections.singletonList(detail(20L, "2", "2", "1.00")));
        return payload;
    }

    @Test
    void 접수방법과_수주구분이_저장되고_조회된다() throws Exception {
        SalesOrderVO reloaded = storedOrder("수주등록");
        reloaded.setReceiptMethod("EMAIL");
        reloaded.setOrderType("NORMAL");
        when(salesOrderDAO.selectOrder(anyMap())).thenReturn(reloaded);

        SalesOrderVO saved = service.createOrder(71L, "user01", validPayload());

        ArgumentCaptor<Map<String, Object>> params = headerParamsCaptor();
        verify(salesOrderDAO).insertOrderHeader(params.capture());
        assertThat(params.getValue().get("receiptMethod")).isEqualTo("EMAIL");
        assertThat(params.getValue().get("orderType")).isEqualTo("NORMAL");
        assertThat(saved.getReceiptMethod()).isEqualTo("EMAIL");
        assertThat(saved.getOrderType()).isEqualTo("NORMAL");
        assertThat(service.getOrder(71L, "user01", 300L).getReceiptMethod()).isEqualTo("EMAIL");
        assertThat(service.getOrder(71L, "user01", 300L).getOrderType()).isEqualTo("NORMAL");
    }

    @Test
    void 수정에서도_접수방법과_수주구분이_저장된다() throws Exception {
        when(salesOrderDAO.selectOrder(anyMap())).thenReturn(storedOrder("수주등록"));
        when(salesOrderDAO.selectOrderDetails(anyMap())).thenReturn(Collections.<SalesOrderDetailVO>emptyList());
        when(salesOrderDAO.updateOrderHeader(anyMap())).thenReturn(1);
        SalesOrderCreateRequestVO payload = validPayload();
        payload.setReceiptMethod("FAX");
        payload.setOrderType("SAMPLE");

        service.updateOrder(71L, "user01", 300L, payload);

        ArgumentCaptor<Map<String, Object>> params = headerParamsCaptor();
        verify(salesOrderDAO).updateOrderHeader(params.capture());
        assertThat(params.getValue().get("receiptMethod")).isEqualTo("FAX");
        assertThat(params.getValue().get("orderType")).isEqualTo("SAMPLE");
    }

    @Test
    void 접수방법이_없으면_400() throws Exception {
        SalesOrderCreateRequestVO payload = validPayload();
        payload.setReceiptMethod("  ");

        assertBadRequest(payload, "접수방법을 선택해 주세요.");
        payload.setReceiptMethod(null);
        assertBadRequest(payload, "접수방법을 선택해 주세요.");
    }

    @Test
    void 수주구분이_없으면_400() throws Exception {
        SalesOrderCreateRequestVO payload = validPayload();
        payload.setOrderType(null);

        assertBadRequest(payload, "수주구분을 선택해 주세요.");
        payload.setOrderType("");
        assertBadRequest(payload, "수주구분을 선택해 주세요.");
    }

    @Test
    void 기존_수주를_값_없이_수정하면_400() throws Exception {
        when(salesOrderDAO.selectOrder(anyMap())).thenReturn(storedOrder("수주등록"));
        SalesOrderCreateRequestVO payload = validPayload();
        payload.setReceiptMethod(null);

        assertThatThrownBy(() -> service.updateOrder(71L, "user01", 300L, payload))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        verify(salesOrderDAO, org.mockito.Mockito.never()).updateOrderHeader(anyMap());
    }

    @Test
    void 없는_공통코드면_400() throws Exception {
        when(salesOrderDAO.existsCommonCode(anyMap())).thenAnswer(inv -> {
            Map<?, ?> m = (Map<?, ?>) inv.getArgument(0);
            return !"NOPE".equals(m.get("code"));
        });
        SalesOrderCreateRequestVO payload = validPayload();
        payload.setReceiptMethod("NOPE");

        assertBadRequest(payload, "접수방법이 올바르지 않습니다.");

        payload = validPayload();
        payload.setOrderType("NOPE");
        assertBadRequest(payload, "수주구분이 올바르지 않습니다.");
    }

    @Test
    void 수주_부가세구분이_저장되고_조회된다() throws Exception {
        SalesOrderVO reloaded = storedOrder("수주등록");
        reloaded.setTaxType("TAXABLE");
        reloaded.setVatIncludedAt("Y");
        when(salesOrderDAO.selectOrder(anyMap())).thenReturn(reloaded);
        SalesOrderCreateRequestVO payload = validPayload();
        payload.setTaxType("TAXABLE");
        payload.setVatIncludedAt("Y");
        payload.setDetails(Collections.singletonList(detail(20L, "100", "10", null)));

        SalesOrderVO saved = service.createOrder(71L, "user01", payload);

        ArgumentCaptor<Map<String, Object>> params = headerParamsCaptor();
        verify(salesOrderDAO).insertOrderHeader(params.capture());
        assertThat(params.getValue().get("taxType")).isEqualTo("TAXABLE");
        assertThat(params.getValue().get("vatIncludedAt")).isEqualTo("Y");
        assertThat(params.getValue().get("totalAmt")).isEqualTo(new BigDecimal("1000.00"));
        assertThat(saved.getTaxType()).isEqualTo("TAXABLE");
        assertThat(saved.getVatIncludedAt()).isEqualTo("Y");
        assertThat(saved.getDetails().get(0).getSupplyAmt()).isEqualByComparingTo("909.09");
        assertThat(saved.getDetails().get(0).getVatAmt()).isEqualByComparingTo("90.91");
        assertThat(service.getOrder(71L, "user01", 300L).getVatIncludedAt()).isEqualTo("Y");
    }

    @Test
    void 영세_면세는_세액이_0으로_저장된다() throws Exception {
        SalesOrderCreateRequestVO payload = validPayload();
        payload.setTaxType("ZERO_RATED");
        payload.setDetails(Collections.singletonList(detail(20L, "2", "500", null)));

        SalesOrderVO saved = service.createOrder(71L, "user01", payload);

        assertThat(saved.getDetails().get(0).getVatAmt()).isEqualByComparingTo("0.00");
        assertThat(saved.getTotalAmt()).isEqualByComparingTo("1000.00");
    }

    @Test
    void 알수없는_부가세구분은_400() throws Exception {
        when(salesOrderDAO.existsCommonCode(anyMap())).thenAnswer(inv -> {
            Map<?, ?> m = (Map<?, ?>) inv.getArgument(0);
            return !"SALES_TAX_TYPE".equals(m.get("groupCode")) || !"NOPE".equals(m.get("code"));
        });
        SalesOrderCreateRequestVO payload = validPayload();
        payload.setTaxType("NOPE");

        assertBadRequest(payload, "사용할 수 없는 부가세구분입니다.");
        payload.setTaxType("TAXABLE");
        payload.setVatIncludedAt("X");
        assertBadRequest(payload, "부가세 포함 여부는 Y 또는 N이어야 합니다.");
    }

    @Test
    void 영세에_포함은_400() throws Exception {
        SalesOrderCreateRequestVO payload = validPayload();
        payload.setTaxType("ZERO_RATED");
        payload.setVatIncludedAt("Y");

        assertBadRequest(payload, "영세·면세는 부가세 포함을 선택할 수 없습니다.");
    }

    @Test
    void 영세에_세액_입력은_400() throws Exception {
        SalesOrderCreateRequestVO payload = validPayload();
        payload.setTaxType("EXEMPT");
        payload.setDetails(Collections.singletonList(detail(20L, "2", "2", "1.00")));

        assertBadRequest(payload, "영세·면세는 세액을 입력할 수 없습니다.");
    }

    @Test
    void 기본값은_과세_미포함() throws Exception {
        SalesOrderCreateRequestVO payload = validPayload();
        payload.setDetails(Collections.singletonList(detail(20L, "100", "10", null)));

        SalesOrderVO saved = service.createOrder(71L, "user01", payload);

        ArgumentCaptor<Map<String, Object>> params = headerParamsCaptor();
        verify(salesOrderDAO).insertOrderHeader(params.capture());
        assertThat(params.getValue().get("taxType")).isEqualTo("TAXABLE");
        assertThat(params.getValue().get("vatIncludedAt")).isEqualTo("N");
        assertThat(saved.getDetails().get(0).getVatAmt()).isEqualByComparingTo("100.00");
        assertThat(saved.getTotalAmt()).isEqualByComparingTo("1100.00");
    }

    @Test
    void 출하된_행이_있으면_부가세설정_변경_거부() throws Exception {
        SalesOrderVO stored = storedOrder("수주등록");
        stored.setTaxType("TAXABLE");
        stored.setVatIncludedAt("N");
        when(salesOrderDAO.selectOrder(anyMap())).thenReturn(stored);
        SalesOrderDetailVO shipped = new SalesOrderDetailVO();
        shipped.setSalesOrderDetailId(400L);
        shipped.setLineNo(1);
        shipped.setMaterialId(20L);
        shipped.setShippedQty(new BigDecimal("1.00"));
        when(salesOrderDAO.selectOrderDetails(anyMap())).thenReturn(Collections.singletonList(shipped));
        SalesOrderCreateRequestVO payload = validPayload();
        payload.setVatIncludedAt("Y");

        assertThatThrownBy(() -> service.updateOrder(71L, "user01", 300L, payload))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> {
                    ResponseStatusException e = (ResponseStatusException) error;
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(e.getReason()).isEqualTo("출하·납품 이력이 있는 수주는 부가세 설정을 변경할 수 없습니다.");
                });
        verify(salesOrderDAO, org.mockito.Mockito.never()).updateOrderHeader(anyMap());
    }

    @Test
    void 출하된_행이_있어도_부가세설정이_같으면_수정된다() throws Exception {
        SalesOrderVO stored = storedOrder("수주등록");
        when(salesOrderDAO.selectOrder(anyMap())).thenReturn(stored);
        SalesOrderDetailVO shipped = new SalesOrderDetailVO();
        shipped.setSalesOrderDetailId(400L);
        shipped.setLineNo(1);
        shipped.setMaterialId(20L);
        shipped.setShippedQty(new BigDecimal("1.00"));
        when(salesOrderDAO.selectOrderDetails(anyMap())).thenReturn(Collections.singletonList(shipped));
        when(salesOrderDAO.updateOrderHeader(anyMap())).thenReturn(1);
        when(salesOrderDAO.updateOrderDetail(anyMap())).thenReturn(1);

        service.updateOrder(71L, "user01", 300L, validPayload());

        verify(salesOrderDAO).updateOrderHeader(anyMap());
    }

    private void assertBadRequest(SalesOrderCreateRequestVO payload, String message) throws Exception {
        assertThatThrownBy(() -> service.createOrder(71L, "user01", payload))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> {
                    ResponseStatusException e = (ResponseStatusException) error;
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(e.getReason()).isEqualTo(message);
                });
        verify(salesOrderDAO, org.mockito.Mockito.never()).insertOrderHeader(anyMap());
    }

    @SuppressWarnings("unchecked")
    private ArgumentCaptor<Map<String, Object>> headerParamsCaptor() {
        return ArgumentCaptor.forClass((Class<Map<String, Object>>) (Class<?>) Map.class);
    }

    private SalesOrderDetailCreateRequestVO detail(
            Long materialId, String quantity, String unitPrice, String vat) {
        SalesOrderDetailCreateRequestVO detail = new SalesOrderDetailCreateRequestVO();
        detail.setMaterialId(materialId);
        detail.setOrderQty(new BigDecimal(quantity));
        detail.setUnitPrice(new BigDecimal(unitPrice));
        detail.setVatAmt(vat == null ? null : new BigDecimal(vat));
        return detail;
    }
}
