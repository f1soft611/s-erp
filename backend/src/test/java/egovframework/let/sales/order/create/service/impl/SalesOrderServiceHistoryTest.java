package egovframework.let.sales.order.create.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.Callable;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.sales.order.create.domain.model.SalesOrderCreateRequestVO;
import egovframework.let.sales.order.create.domain.model.SalesOrderDetailCreateRequestVO;
import egovframework.let.sales.order.create.domain.model.SalesOrderDetailVO;
import egovframework.let.sales.order.create.domain.model.SalesOrderVO;
import egovframework.let.sales.order.create.domain.repository.SalesOrderDAO;
import egovframework.let.sales.shipment.deliveryplan.service.SalesDeliveryPlanService;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.history.change.domain.model.SystemChangeHistoryVO;
import egovframework.let.system.history.change.domain.repository.SystemChangeHistoryDAO;
import egovframework.let.system.history.change.service.impl.SystemChangeHistoryServiceImpl;
import egovframework.let.system.policies.service.SystemPolicyService;

/** 수주 등록·수정·삭제가 업무 변경 이력 공통 서비스를 올바른 인자로 호출하는지 확인한다. */
class SalesOrderServiceHistoryTest {

    private final SalesOrderDAO dao = mock(SalesOrderDAO.class);
    private final IdSequenceService idSequenceService = mock(IdSequenceService.class);
    private final SalesDeliveryPlanService planService = mock(SalesDeliveryPlanService.class);
    private final SystemPolicyService policyService = mock(SystemPolicyService.class);
    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private SalesOrderServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        service = new SalesOrderServiceImpl(dao, idSequenceService, planService, policyService, history,
                org.mockito.Mockito.mock(egovframework.let.sales.order.status.service.SalesLineStatusService.class),
                org.mockito.Mockito.mock(egovframework.let.co.master.itempartnerprice.service.ItemPriceLookupService.class));
        Map<String, Object> rule = new HashMap<String, Object>();
        rule.put("places", 2);
        rule.put("rounding", "HALF_UP");
        when(policyService.getGridDecimals(71L)).thenReturn(Collections.singletonMap("SALES", rule));
        when(planService.getMode(71L)).thenReturn("MANUAL");
        when(planService.lockModeForPlanCreation(71L)).thenReturn("MANUAL");
        when(dao.existsCustomer(anyMap())).thenReturn(true);
        when(dao.existsDestination(anyMap())).thenReturn(true);
        when(dao.existsMaterial(anyMap())).thenReturn(true);
        when(dao.existsCommonCode(anyMap())).thenReturn(true);
        when(dao.insertOrderHeader(anyMap())).thenReturn(300L);
        when(dao.insertOrderDetail(anyMap())).thenReturn(400L);
        when(dao.selectOrderForUpdate(anyMap())).thenReturn(stored());
        when(idSequenceService.nextValue("SALES_ORDER_NO", "71", "20261027")).thenReturn(1L);
    }

    @Test
    void createRecordsTheSavedOrderWithItsDetails() throws Exception {
        SalesOrderVO reloaded = stored();
        when(dao.selectOrder(anyMap())).thenReturn(reloaded);
        SalesOrderVO saved = service.createOrder(71L, "user01", payload());

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Callable<Object>> after = ArgumentCaptor.forClass(Callable.class);
        verify(history).recordCreateWithSnapshot(eq(ChangeDoc.SALES_ORDER), eq(71L), eq("user01"), eq(300L),
                eq(saved.getOrderNo()), after.capture());
        assertThat(after.getValue().call()).isSameAs(reloaded);
        assertThat(saved.getDetails()).hasSize(1);
    }

    @Test
    void createHistoryIncludesReloadedDisplayFields() throws Exception {
        SystemChangeHistoryDAO historyDao = mock(SystemChangeHistoryDAO.class);
        SystemChangeHistoryService realHistory = new SystemChangeHistoryServiceImpl(
                historyDao, mock(PlatformTransactionManager.class));
        service = new SalesOrderServiceImpl(dao, idSequenceService, planService, policyService, realHistory,
                org.mockito.Mockito.mock(egovframework.let.sales.order.status.service.SalesLineStatusService.class),
                org.mockito.Mockito.mock(egovframework.let.co.master.itempartnerprice.service.ItemPriceLookupService.class));
        SalesOrderVO reloaded = stored();
        reloaded.setCustomerCode("C-10");
        reloaded.setCustomerName("Customer");
        reloaded.setDestinationCode("D-90");
        reloaded.setDestinationName("Destination");
        reloaded.setBillingCustomerCode("C-11");
        reloaded.setBillingCustomerName("Billing");
        reloaded.setCreatedBy("user01");
        reloaded.setCreatedByName("Writer");
        reloaded.setCreatedAt("2026-10-27 12:00");
        SalesOrderDetailVO line = detail(400L, 1, 20L);
        line.setMaterialCode("M-20");
        line.setMaterialName("Material");
        when(dao.selectOrder(anyMap())).thenReturn(reloaded);
        when(dao.selectOrderDetails(anyMap())).thenReturn(Collections.singletonList(line));

        service.createOrder(71L, "user01", payload());

        ArgumentCaptor<SystemChangeHistoryVO> captured = ArgumentCaptor.forClass(SystemChangeHistoryVO.class);
        verify(historyDao).insert(captured.capture());
        JsonNode snapshot = new ObjectMapper().readTree(captured.getValue().getAfterSnapshot());
        assertThat(snapshot.path("customerCode").asText()).isEqualTo("C-10");
        assertThat(snapshot.path("customerName").asText()).isEqualTo("Customer");
        assertThat(snapshot.path("destinationCode").asText()).isEqualTo("D-90");
        assertThat(snapshot.path("destinationName").asText()).isEqualTo("Destination");
        assertThat(snapshot.path("billingCustomerCode").asText()).isEqualTo("C-11");
        assertThat(snapshot.path("billingCustomerName").asText()).isEqualTo("Billing");
        assertThat(snapshot.path("createdBy").asText()).isEqualTo("user01");
        assertThat(snapshot.path("createdByName").asText()).isEqualTo("Writer");
        assertThat(snapshot.path("createdAt").asText()).isEqualTo("2026-10-27 12:00");
        assertThat(snapshot.path("details").get(0).path("materialCode").asText()).isEqualTo("M-20");
        assertThat(snapshot.path("details").get(0).path("materialName").asText()).isEqualTo("Material");
    }

    @Test
    void 변경이력에_접수방법_수주구분이_기록된다() throws Exception {
        SystemChangeHistoryDAO historyDao = mock(SystemChangeHistoryDAO.class);
        SystemChangeHistoryService realHistory = new SystemChangeHistoryServiceImpl(
                historyDao, mock(PlatformTransactionManager.class));
        service = new SalesOrderServiceImpl(dao, idSequenceService, planService, policyService, realHistory,
                org.mockito.Mockito.mock(egovframework.let.sales.order.status.service.SalesLineStatusService.class),
                org.mockito.Mockito.mock(egovframework.let.co.master.itempartnerprice.service.ItemPriceLookupService.class));
        SalesOrderVO reloaded = stored();
        reloaded.setReceiptMethod("EMAIL");
        reloaded.setOrderType("SAMPLE");
        when(dao.selectOrder(anyMap())).thenReturn(reloaded);
        when(dao.selectOrderDetails(anyMap())).thenReturn(Collections.singletonList(detail(400L, 1, 20L)));

        service.createOrder(71L, "user01", payload());

        ArgumentCaptor<SystemChangeHistoryVO> captured = ArgumentCaptor.forClass(SystemChangeHistoryVO.class);
        verify(historyDao).insert(captured.capture());
        JsonNode snapshot = new ObjectMapper().readTree(captured.getValue().getAfterSnapshot());
        assertThat(snapshot.path("receiptMethod").asText()).isEqualTo("EMAIL");
        assertThat(snapshot.path("orderType").asText()).isEqualTo("SAMPLE");
    }

    @Test
    void 변경이력에_부가세구분_부가세포함이_기록된다() throws Exception {
        SystemChangeHistoryDAO historyDao = mock(SystemChangeHistoryDAO.class);
        SystemChangeHistoryService realHistory = new SystemChangeHistoryServiceImpl(
                historyDao, mock(PlatformTransactionManager.class));
        service = new SalesOrderServiceImpl(dao, idSequenceService, planService, policyService, realHistory,
                org.mockito.Mockito.mock(egovframework.let.sales.order.status.service.SalesLineStatusService.class),
                org.mockito.Mockito.mock(egovframework.let.co.master.itempartnerprice.service.ItemPriceLookupService.class));
        SalesOrderVO reloaded = stored();
        reloaded.setTaxType("TAXABLE");
        reloaded.setVatIncludedAt("Y");
        when(dao.selectOrder(anyMap())).thenReturn(reloaded);
        when(dao.selectOrderDetails(anyMap())).thenReturn(Collections.singletonList(detail(400L, 1, 20L)));

        service.createOrder(71L, "user01", payload());

        ArgumentCaptor<SystemChangeHistoryVO> captured = ArgumentCaptor.forClass(SystemChangeHistoryVO.class);
        verify(historyDao).insert(captured.capture());
        JsonNode snapshot = new ObjectMapper().readTree(captured.getValue().getAfterSnapshot());
        assertThat(snapshot.path("taxType").asText()).isEqualTo("TAXABLE");
        assertThat(snapshot.path("vatIncludedAt").asText()).isEqualTo("Y");
    }

    @Test
    void createDoesNotRecordWhenValidationFails() throws Exception {
        SalesOrderCreateRequestVO bad = payload();
        bad.setSalesDestinationId(null);

        assertThatThrownBy(() -> service.createOrder(71L, "user01", bad)).isInstanceOf(ResponseStatusException.class);

        verifyNoInteractions(history);
    }

    @Test
    void updateRecordsBeforeFromTheLockedStateAndAfterFromTheReloadedOrder() throws Exception {
        SalesOrderDetailVO existing = detail(401L, 1, 20L);
        SalesOrderVO beforeHeader = stored();
        beforeHeader.setCustomerName("old-customer");
        when(dao.selectOrder(anyMap())).thenReturn(beforeHeader);
        when(dao.selectOrderDetails(anyMap())).thenReturn(Collections.singletonList(existing));
        when(dao.updateOrderHeader(anyMap())).thenReturn(1);
        when(dao.updateOrderDetail(anyMap())).thenReturn(1);

        SalesOrderVO updated = service.updateOrder(71L, "user02", 300L, payload());

        ArgumentCaptor<Object> before = ArgumentCaptor.forClass(Object.class);
        ArgumentCaptor<Object> after = ArgumentCaptor.forClass(Object.class);
        verify(history).recordUpdate(eq(ChangeDoc.SALES_ORDER), eq(71L), eq("user02"), eq(300L),
                eq("SO-20261027-0001"), before.capture(), after.capture());
        SalesOrderVO beforeSnapshot = (SalesOrderVO) before.getValue();
        assertThat(beforeSnapshot.getCustomerName()).isEqualTo("old-customer");
        assertThat(beforeSnapshot.getDetails()).containsExactly(existing);
        assertThat(after.getValue()).isSameAs(updated);
    }

    @Test
    void updateDoesNotRecordWhenTheOrderIsRejected() throws Exception {
        when(dao.selectOrderForUpdate(anyMap())).thenReturn(storedWithStatus("출하완료"));

        assertThatThrownBy(() -> service.updateOrder(71L, "user02", 300L, payload()))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(error -> ((ResponseStatusException) error).getStatus()).isEqualTo(HttpStatus.CONFLICT);

        verifyNoInteractions(history);
    }

    @Test
    void deleteRecordsTheOrderAsItWasBeforeDeletion() throws Exception {
        SalesOrderDetailVO existing = detail(401L, 1, 20L);
        when(dao.selectOrder(anyMap())).thenReturn(stored());
        when(dao.selectOrderDetails(anyMap())).thenReturn(Collections.singletonList(existing));
        when(dao.softDeleteOrderHeader(anyMap())).thenReturn(1);

        service.deleteOrder(71L, "user02", 300L);

        ArgumentCaptor<Object> before = ArgumentCaptor.forClass(Object.class);
        verify(history).recordDelete(eq(ChangeDoc.SALES_ORDER), eq(71L), eq("user02"), eq(300L),
                eq("SO-20261027-0001"), before.capture());
        assertThat(((SalesOrderVO) before.getValue()).getDetails()).containsExactly(existing);
        verify(history, never()).recordCreate(any(ChangeDoc.class), anyLong(), anyString(), anyLong(), anyString(),
                any());
    }

    @Test
    void deleteDoesNotRecordWhenReferencesBlockIt() throws Exception {
        when(dao.countDeliveryReferences(anyMap())).thenReturn(1);

        assertThatThrownBy(() -> service.deleteOrder(71L, "user02", 300L)).isInstanceOf(ResponseStatusException.class);

        verifyNoInteractions(history);
    }

    private SalesOrderVO stored() {
        return storedWithStatus("수주등록");
    }

    private SalesOrderVO storedWithStatus(String status) {
        SalesOrderVO order = new SalesOrderVO();
        order.setSalesOrderId(300L);
        order.setTenantId(71L);
        order.setOrderNo("SO-20261027-0001");
        order.setOrderDt(LocalDate.of(2026, 10, 27));
        order.setCustomerId(10L);
        order.setStatus(status);
        return order;
    }

    private SalesOrderDetailVO detail(Long id, int lineNo, Long materialId) {
        SalesOrderDetailVO detail = new SalesOrderDetailVO();
        detail.setSalesOrderDetailId(id);
        detail.setSalesOrderId(300L);
        detail.setTenantId(71L);
        detail.setLineNo(lineNo);
        detail.setMaterialId(materialId);
        detail.setOrderQty(new BigDecimal("2.00"));
        detail.setShippedQty(new BigDecimal("0.00"));
        return detail;
    }

    private SalesOrderCreateRequestVO payload() {
        SalesOrderCreateRequestVO payload = new SalesOrderCreateRequestVO();
        payload.setOrderDt(LocalDate.of(2026, 10, 27));
        payload.setCustomerId(10L);
        payload.setSalesDestinationId(90L);
        payload.setBillingCustomerId(11L);
        payload.setReceiptMethod("EMAIL");
        payload.setOrderType("SAMPLE");
        SalesOrderDetailCreateRequestVO line = new SalesOrderDetailCreateRequestVO();
        line.setMaterialId(20L);
        line.setOrderQty(new BigDecimal("2"));
        line.setUnitPrice(new BigDecimal("2"));
        line.setVatAmt(new BigDecimal("1.00"));
        payload.setDetails(Collections.singletonList(line));
        return payload;
    }
}
