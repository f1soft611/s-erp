package egovframework.let.materials.order.create.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.same;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.materials.common.DecimalPolicyTestSupport;
import egovframework.let.materials.order.create.domain.model.PurchaseOrderArrivalQtyVO;
import egovframework.let.materials.order.create.domain.model.PurchaseOrderConfirmRowVO;
import egovframework.let.materials.order.create.domain.model.PurchaseOrderDetailSaveRequestVO;
import egovframework.let.materials.order.create.domain.model.PurchaseOrderDetailVO;
import egovframework.let.materials.order.create.domain.model.PurchaseOrderReceiptCloseDetailVO;
import egovframework.let.materials.order.create.domain.model.PurchaseOrderReceiptCloseRequestVO;
import egovframework.let.materials.order.create.domain.model.PurchaseOrderSaveRequestVO;
import egovframework.let.materials.order.create.domain.model.PurchaseOrderVO;
import egovframework.let.materials.order.create.domain.repository.PurchaseOrderDAO;
import egovframework.let.materials.request.confirm.domain.repository.PurchaseRequestConfirmDAO;
import egovframework.let.materials.request.create.domain.model.PurchaseRequestRequesterVO;
import egovframework.let.materials.request.create.domain.repository.PurchaseRequestDAO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

/** 발주 등록·수정·입고대기 마감·취소가 업무 변경 이력 공통 서비스를 올바른 인자로 호출하는지 확인한다. */
class PurchaseOrderServiceHistoryTest {

    private static final Long TENANT = 1L;
    private static final String USER = "user01";
    private static final Long ORDER_ID = 700L;
    private static final LocalDate ORDER_DT = LocalDate.of(2026, 11, 13);

    @Mock
    private PurchaseOrderDAO orderDAO;
    @Mock
    private PurchaseRequestDAO requestDAO;
    @Mock
    private PurchaseRequestConfirmDAO confirmDAO;
    @Mock
    private IdSequenceService idSequenceService;

    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private PurchaseOrderServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        MockitoAnnotations.openMocks(this);
        service = new PurchaseOrderServiceImpl(orderDAO, requestDAO, confirmDAO, idSequenceService,
                DecimalPolicyTestSupport.policyService(), history);
        PurchaseRequestRequesterVO requester = new PurchaseRequestRequesterVO();
        requester.setUserId(7L);
        requester.setDepartmentId(3L);
        when(requestDAO.selectRequester(anyMap())).thenReturn(requester);
        when(confirmDAO.existsSupplier(anyMap())).thenReturn(true);
        when(confirmDAO.existsWarehouse(anyMap())).thenReturn(true);
        when(confirmDAO.existsOrderType(anyMap())).thenReturn(true);
        when(requestDAO.existsUseType(anyMap())).thenReturn(true);
        when(orderDAO.existsTaxType(anyMap())).thenReturn(true);
        when(orderDAO.insertOrderHeader(anyMap())).thenReturn(ORDER_ID);
        when(orderDAO.insertOrderDetail(anyMap())).thenReturn(1L);
        when(orderDAO.updateOrderDetail(anyMap())).thenReturn(1);
        when(orderDAO.deleteOrderDetail(anyMap())).thenReturn(1);
        when(orderDAO.updateOrderHeader(anyMap())).thenReturn(1);
        when(orderDAO.cancelOrderHeader(anyMap())).thenReturn(1);
        when(orderDAO.selectOrderForUpdate(anyMap())).thenReturn(order("Y", "before"));
        when(orderDAO.selectOrderDetails(anyMap())).thenReturn(Arrays.asList(
                existing(11L, 1, 51L, "10", "1000"), existing(12L, 2, 52L, "5", "2000")));
        when(idSequenceService.nextValue("MATERIAL_ORDER_NO", "1", "20261113")).thenReturn(7L);
        when(orderDAO.selectConfirmRows(anyMap())).thenAnswer(invocation -> {
            Map<String, Object> params = invocation.getArgument(0);
            List<PurchaseOrderConfirmRowVO> rows = new ArrayList<PurchaseOrderConfirmRowVO>();
            for (Object id : (List<?>) params.get("detailIds")) {
                rows.add(confirmRow((Long) id));
            }
            return rows;
        });
    }

    @Test
    void createRecordsTheSavedOrderWithItsNumber() throws Exception {
        PurchaseOrderVO saved = order("Y", "created");
        saved.setOrderNo("PO-20261113-0007");
        when(orderDAO.selectOrder(anyMap())).thenReturn(saved);
        when(orderDAO.selectOrderDetails(anyMap())).thenReturn(Collections.<PurchaseOrderDetailVO>emptyList());

        PurchaseOrderVO result = service.createOrder(TENANT, USER, createPayload());

        assertThat(result).isSameAs(saved);
        verify(history).recordCreate(eq(ChangeDoc.PURCHASE_ORDER), eq(TENANT), eq(USER), eq(ORDER_ID),
                eq("PO-20261113-0007"), same(saved));
    }

    @Test
    void createDoesNotRecordWhenTheHeaderSaveFails() throws Exception {
        when(orderDAO.insertOrderHeader(anyMap())).thenReturn(null);

        assertThatThrownBy(() -> service.createOrder(TENANT, USER, createPayload()))
                .isInstanceOf(IllegalStateException.class);

        verifyNoInteractions(history);
    }

    @Test
    void updateRecordsTheBeforeAndAfterOrders() throws Exception {
        PurchaseOrderVO before = order("Y", "before");
        PurchaseOrderVO after = order("Y", "after");
        after.setOrderNo("PO-20261113-0007");
        when(orderDAO.selectOrder(anyMap())).thenReturn(before, after);

        service.updateOrder(TENANT, USER, ORDER_ID, updatePayload());

        ArgumentCaptor<Object> beforeCaptor = ArgumentCaptor.forClass(Object.class);
        ArgumentCaptor<Object> afterCaptor = ArgumentCaptor.forClass(Object.class);
        verify(history).recordUpdate(eq(ChangeDoc.PURCHASE_ORDER), eq(TENANT), eq(USER), eq(ORDER_ID),
                eq("PO-20261113-0007"), beforeCaptor.capture(), afterCaptor.capture());
        assertThat(((PurchaseOrderVO) beforeCaptor.getValue()).getRemark()).isEqualTo("before");
        assertThat(((PurchaseOrderVO) afterCaptor.getValue()).getRemark()).isEqualTo("after");
    }

    @Test
    void updateDoesNotRecordWhenAHeaderWriteIsRejected() throws Exception {
        when(orderDAO.selectOrder(anyMap())).thenReturn(order("Y", "before"));
        when(orderDAO.updateOrderHeader(anyMap())).thenReturn(0);

        assertThatThrownBy(() -> service.updateOrder(TENANT, USER, ORDER_ID, updatePayload()))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        exception -> assertThat(exception.getStatus()).isEqualTo(HttpStatus.CONFLICT));

        verifyNoInteractions(history);
    }

    @Test
    void receiptCloseIsRecordedAsAnUpdateOfTheOrder() throws Exception {
        PurchaseOrderVO before = order("Y", "before");
        PurchaseOrderVO after = order("Y", "after");
        after.setOrderNo("PO-20261113-0007");
        when(orderDAO.selectOrder(anyMap())).thenReturn(before, after);
        PurchaseOrderReceiptCloseDetailVO detail = new PurchaseOrderReceiptCloseDetailVO();
        detail.setPurchaseOrderDetailId(11L);
        detail.setReceiptCloseAt("Y");
        PurchaseOrderReceiptCloseRequestVO payload = new PurchaseOrderReceiptCloseRequestVO();
        payload.setDetails(new ArrayList<PurchaseOrderReceiptCloseDetailVO>(Collections.singletonList(detail)));

        service.saveReceiptClose(TENANT, USER, ORDER_ID, payload);

        verify(history).recordUpdate(eq(ChangeDoc.PURCHASE_ORDER), eq(TENANT), eq(USER), eq(ORDER_ID),
                eq("PO-20261113-0007"), same(before), same(after));
    }

    @Test
    void cancelIsRecordedAsAnUpdateFromActiveToCanceled() throws Exception {
        PurchaseOrderVO before = order("Y", "before");
        PurchaseOrderVO canceled = order("N", "before");
        canceled.setOrderNo("PO-20261113-0007");
        when(orderDAO.selectOrder(anyMap())).thenReturn(before, canceled);

        service.cancelOrder(TENANT, USER, ORDER_ID);

        verify(history).recordUpdate(eq(ChangeDoc.PURCHASE_ORDER), eq(TENANT), eq(USER), eq(ORDER_ID),
                eq("PO-20261113-0007"), same(before), same(canceled));
    }

    @Test
    void cancelDoesNotRecordWhenAnArrivalBlocksIt() throws Exception {
        PurchaseOrderArrivalQtyVO arrived = new PurchaseOrderArrivalQtyVO();
        arrived.setPurchaseOrderDetailId(11L);
        arrived.setArrivedQty(new BigDecimal("3"));
        when(orderDAO.selectArrivedQtyByOrderDetail(anyMap())).thenReturn(Collections.singletonList(arrived));

        assertThatThrownBy(() -> service.cancelOrder(TENANT, USER, ORDER_ID))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        exception -> assertThat(exception.getStatus()).isEqualTo(HttpStatus.CONFLICT));

        verifyNoInteractions(history);
    }

    @Test
    void markPrintedIsNotRecordedBecauseItOnlyStampsThePrintMark() throws Exception {
        when(orderDAO.selectOrder(anyMap())).thenReturn(order("Y", "before"));
        when(orderDAO.updatePrintMark(anyMap())).thenReturn(1);

        service.markPrinted(TENANT, USER, ORDER_ID);

        verify(history, never()).recordUpdate(any(), any(), any(), any(), any(), any(), any());
    }

    private PurchaseOrderVO order(String useAt, String remark) {
        PurchaseOrderVO order = new PurchaseOrderVO();
        order.setPurchaseOrderId(ORDER_ID);
        order.setSupplierId(20L);
        order.setCurrencyCode("KRW");
        order.setSourceType("CONFIRM");
        order.setTaxType("TAXABLE");
        order.setVatIncludedAt("N");
        order.setOrderDt(ORDER_DT);
        order.setUseAt(useAt);
        order.setRemark(remark);
        return order;
    }

    private PurchaseOrderDetailVO existing(Long id, int lineNo, Long requestDetailId, String qty, String price) {
        PurchaseOrderDetailVO detail = new PurchaseOrderDetailVO();
        detail.setPurchaseOrderDetailId(id);
        detail.setLineNo(lineNo);
        detail.setPurchaseRequestDetailId(requestDetailId);
        detail.setMaterialId(requestDetailId + 100);
        detail.setOrderQty(new BigDecimal(qty));
        detail.setUnitPrice(new BigDecimal(price));
        detail.setDeliveryDt(LocalDate.of(2026, 11, 24));
        detail.setWarehouseId(30L);
        detail.setOrderType("RAW_MATERIAL");
        detail.setUseType("PRODUCTION");
        detail.setInspectAt("N");
        return detail;
    }

    private PurchaseOrderConfirmRowVO confirmRow(Long detailId) {
        PurchaseOrderConfirmRowVO row = new PurchaseOrderConfirmRowVO();
        row.setPurchaseRequestDetailId(detailId);
        row.setPurchaseConfirmId(900L);
        row.setConfirmUseAt("Y");
        row.setMaterialId(detailId + 100);
        row.setMaterialTypeCode("RAW");
        row.setInspectAt("N");
        row.setConfirmQty(new BigDecimal("10"));
        row.setOrderedQty(new BigDecimal("0"));
        row.setOrderCloseAt("N");
        row.setSupplierId(20L);
        row.setCurrencyCode("KRW");
        row.setOrderType("RAW_ORDER");
        row.setUseType("PRODUCTION");
        row.setWarehouseId(30L);
        row.setConfirmDeliveryDt(LocalDate.of(2026, 11, 20));
        return row;
    }

    private PurchaseOrderSaveRequestVO createPayload() {
        PurchaseOrderDetailSaveRequestVO line = new PurchaseOrderDetailSaveRequestVO();
        line.setPurchaseRequestDetailId(51L);
        line.setOrderQty(new BigDecimal("10"));
        line.setUnitPrice(new BigDecimal("100"));
        PurchaseOrderSaveRequestVO payload = new PurchaseOrderSaveRequestVO();
        payload.setSourceType("CONFIRM");
        payload.setOrderDt(ORDER_DT);
        payload.setSupplierId(20L);
        payload.setTaxType("TAXABLE");
        payload.setVatIncludedAt("N");
        payload.setDetails(new ArrayList<PurchaseOrderDetailSaveRequestVO>(Collections.singletonList(line)));
        return payload;
    }

    private PurchaseOrderSaveRequestVO updatePayload() {
        PurchaseOrderSaveRequestVO payload = new PurchaseOrderSaveRequestVO();
        payload.setOrderDt(ORDER_DT);
        payload.setTaxType("TAXABLE");
        payload.setVatIncludedAt("N");
        payload.setRemark("after");
        payload.setDetails(new ArrayList<PurchaseOrderDetailSaveRequestVO>(Arrays.asList(
                updateLine(11L, "20", "1000"), updateLine(12L, "5", "2000"))));
        return payload;
    }

    private PurchaseOrderDetailSaveRequestVO updateLine(Long id, String qty, String price) {
        PurchaseOrderDetailSaveRequestVO line = new PurchaseOrderDetailSaveRequestVO();
        line.setPurchaseOrderDetailId(id);
        line.setOrderQty(new BigDecimal(qty));
        line.setUnitPrice(new BigDecimal(price));
        return line;
    }
}
