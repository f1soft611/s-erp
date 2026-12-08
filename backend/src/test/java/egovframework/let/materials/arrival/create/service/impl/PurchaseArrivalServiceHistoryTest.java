package egovframework.let.materials.arrival.create.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.same;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.materials.arrival.create.domain.model.PurchaseArrivalDetailSaveRequestVO;
import egovframework.let.materials.arrival.create.domain.model.PurchaseArrivalDetailVO;
import egovframework.let.materials.arrival.create.domain.model.PurchaseArrivalOrderRowVO;
import egovframework.let.materials.arrival.create.domain.model.PurchaseArrivalSaveRequestVO;
import egovframework.let.materials.arrival.create.domain.model.PurchaseArrivalVO;
import egovframework.let.materials.arrival.create.domain.repository.PurchaseArrivalDAO;
import egovframework.let.materials.common.DecimalPolicyTestSupport;
import egovframework.let.materials.order.create.domain.repository.PurchaseOrderDAO;
import egovframework.let.materials.receipt.create.service.PurchaseReceiptService;
import egovframework.let.materials.request.confirm.domain.repository.PurchaseRequestConfirmDAO;
import egovframework.let.materials.request.create.domain.model.PurchaseRequestRequesterVO;
import egovframework.let.materials.request.create.domain.repository.PurchaseRequestDAO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

/** 가입고 등록·수정·취소가 업무 변경 이력 공통 서비스를 올바른 인자로 호출하는지 확인한다. */
class PurchaseArrivalServiceHistoryTest {

    private static final Long TENANT = 1L;
    private static final String USER = "user01";
    private static final Long ARRIVAL_ID = 800L;
    private static final String ARRIVAL_NO = "MP-20261116-0001";
    private static final LocalDate ARRIVAL_DT = LocalDate.of(2026, 11, 16);

    @Mock
    private PurchaseArrivalDAO arrivalDAO;
    @Mock
    private PurchaseOrderDAO orderDAO;
    @Mock
    private PurchaseRequestConfirmDAO confirmDAO;
    @Mock
    private PurchaseRequestDAO requestDAO;
    @Mock
    private IdSequenceService idSequenceService;
    @Mock
    private PurchaseReceiptService receiptService;

    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private final Map<Long, PurchaseArrivalOrderRowVO> orderRows = new HashMap<Long, PurchaseArrivalOrderRowVO>();
    private PurchaseArrivalServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        MockitoAnnotations.openMocks(this);
        service = new PurchaseArrivalServiceImpl(arrivalDAO, orderDAO, confirmDAO, requestDAO, idSequenceService,
                receiptService, DecimalPolicyTestSupport.policyService(), history, new egovframework.let.co.master.location.service.impl.LocationServiceImpl(org.mockito.Mockito.mock(egovframework.let.co.master.location.domain.repository.LocationDAO.class), DecimalPolicyTestSupport.policyService(), org.mockito.Mockito.mock(SystemChangeHistoryService.class)));
        orderRows.clear();
        orderRows.put(11L, orderRow(11L, "10", "6", "Y"));
        orderRows.put(12L, orderRow(12L, "4", "0", "N"));
        when(confirmDAO.existsSupplier(anyMap())).thenReturn(true);
        when(confirmDAO.existsWarehouse(anyMap())).thenReturn(true);
        when(orderDAO.existsTaxType(anyMap())).thenReturn(true);
        PurchaseRequestRequesterVO requester = new PurchaseRequestRequesterVO();
        requester.setUserId(5L);
        requester.setDepartmentId(7L);
        when(requestDAO.selectRequester(anyMap())).thenReturn(requester);
        when(idSequenceService.nextValue(anyString(), anyString(), anyString())).thenReturn(1L);
        when(arrivalDAO.selectOrderRows(anyMap())).thenAnswer(invocation -> {
            Map<String, Object> params = invocation.getArgument(0);
            List<PurchaseArrivalOrderRowVO> rows = new ArrayList<PurchaseArrivalOrderRowVO>();
            for (Object id : (List<?>) params.get("detailIds")) {
                if (orderRows.containsKey(id)) {
                    rows.add(orderRows.get(id));
                }
            }
            return rows;
        });
        when(arrivalDAO.insertArrivalHeader(anyMap())).thenReturn(ARRIVAL_ID);
        when(arrivalDAO.insertArrivalDetail(anyMap())).thenReturn(801L);
        when(arrivalDAO.selectArrivalDetails(anyMap())).thenReturn(Arrays.asList(
                existing(21L, 1, 11L, "5", "1000"), existing(22L, 2, 12L, "2", "2000"),
                existing(23L, 3, 11L, "1", "500")));
        when(arrivalDAO.selectArrivalForUpdate(anyMap())).thenReturn(arrival("Y", "before"));
        when(arrivalDAO.updateArrivalHeader(anyMap())).thenReturn(1);
        when(arrivalDAO.updateArrivalDetail(anyMap())).thenReturn(1);
        when(arrivalDAO.deleteArrivalDetail(anyMap())).thenReturn(1);
        when(arrivalDAO.cancelArrivalHeader(anyMap())).thenReturn(1);
    }

    @Test
    void createRecordsTheSavedArrivalWithItsNumber() throws Exception {
        PurchaseArrivalVO saved = arrival("Y", "created");
        saved.setArrivalNo(ARRIVAL_NO);
        when(arrivalDAO.selectArrival(anyMap())).thenReturn(saved);

        PurchaseArrivalVO result = service.createArrival(TENANT, USER, createPayload());

        assertThat(result).isSameAs(saved);
        verify(history).recordCreate(eq(ChangeDoc.PURCHASE_ARRIVAL), eq(TENANT), eq(USER), eq(ARRIVAL_ID),
                eq(ARRIVAL_NO), same(saved));
    }

    @Test
    void createDoesNotRecordWhenTheHeaderSaveFails() throws Exception {
        when(arrivalDAO.insertArrivalHeader(anyMap())).thenReturn(null);

        assertThatThrownBy(() -> service.createArrival(TENANT, USER, createPayload()))
                .isInstanceOf(IllegalStateException.class);

        verifyNoInteractions(history);
    }

    @Test
    void updateRecordsTheBeforeAndAfterArrivals() throws Exception {
        PurchaseArrivalVO before = arrival("Y", "before");
        PurchaseArrivalVO after = arrival("Y", "after");
        after.setArrivalNo(ARRIVAL_NO);
        when(arrivalDAO.selectArrival(anyMap())).thenReturn(before, after);

        service.updateArrival(TENANT, USER, ARRIVAL_ID, updatePayload());

        verify(history).recordUpdate(eq(ChangeDoc.PURCHASE_ARRIVAL), eq(TENANT), eq(USER), eq(ARRIVAL_ID),
                eq(ARRIVAL_NO), same(before), same(after));
    }

    @Test
    void updateDoesNotRecordWhenAHeaderWriteIsRejected() throws Exception {
        when(arrivalDAO.selectArrival(anyMap())).thenReturn(arrival("Y", "before"));
        when(arrivalDAO.updateArrivalHeader(anyMap())).thenReturn(0);

        assertThatThrownBy(() -> service.updateArrival(TENANT, USER, ARRIVAL_ID, updatePayload()))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        exception -> assertThat(exception.getStatus()).isEqualTo(HttpStatus.CONFLICT));

        verifyNoInteractions(history);
    }

    @Test
    void cancelIsRecordedAsAnUpdateFromActiveToCanceled() throws Exception {
        PurchaseArrivalVO before = arrival("Y", "before");
        PurchaseArrivalVO canceled = arrival("N", "before");
        canceled.setArrivalNo(ARRIVAL_NO);
        when(arrivalDAO.selectArrival(anyMap())).thenReturn(before, canceled);

        service.cancelArrival(TENANT, USER, ARRIVAL_ID);

        verify(history).recordUpdate(eq(ChangeDoc.PURCHASE_ARRIVAL), eq(TENANT), eq(USER), eq(ARRIVAL_ID),
                eq(ARRIVAL_NO), same(before), same(canceled));
    }

    @Test
    void cancelDoesNotRecordWhenAReceiptLocksTheRow() throws Exception {
        PurchaseArrivalDetailVO receipted = existing(21L, 1, 11L, "5", "1000");
        receipted.setReceiptNo("MI-20261117-0001");
        when(arrivalDAO.selectArrival(anyMap())).thenReturn(arrival("Y", "before"));
        when(arrivalDAO.selectArrivalDetails(anyMap())).thenReturn(Collections.singletonList(receipted));

        assertThatThrownBy(() -> service.cancelArrival(TENANT, USER, ARRIVAL_ID))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        exception -> assertThat(exception.getStatus()).isEqualTo(HttpStatus.CONFLICT));

        verifyNoInteractions(history);
    }

    private PurchaseArrivalVO arrival(String useAt, String remark) {
        PurchaseArrivalVO arrival = new PurchaseArrivalVO();
        arrival.setPurchaseArrivalId(ARRIVAL_ID);
        arrival.setArrivalDt(ARRIVAL_DT);
        arrival.setSupplierId(20L);
        arrival.setCurrencyCode("KRW");
        arrival.setTaxType("TAXABLE");
        arrival.setVatIncludedAt("N");
        arrival.setUseAt(useAt);
        arrival.setRemark(remark);
        return arrival;
    }

    private PurchaseArrivalOrderRowVO orderRow(Long id, String orderQty, String arrivedQty, String inspectAt) {
        PurchaseArrivalOrderRowVO row = new PurchaseArrivalOrderRowVO();
        row.setPurchaseOrderDetailId(id);
        row.setOrderUseAt("Y");
        row.setSupplierId(20L);
        row.setCurrencyCode("KRW");
        row.setMaterialId(id + 100);
        row.setOrderQty(new BigDecimal(orderQty));
        row.setArrivedQty(new BigDecimal(arrivedQty));
        row.setUnitPrice(new BigDecimal("1000"));
        row.setWarehouseId(30L);
        row.setInspectAt(inspectAt);
        row.setReceiptCloseAt("N");
        return row;
    }

    private PurchaseArrivalDetailVO existing(Long id, int lineNo, Long orderDetailId, String qty, String price) {
        PurchaseArrivalDetailVO detail = new PurchaseArrivalDetailVO();
        detail.setPurchaseArrivalDetailId(id);
        detail.setLineNo(lineNo);
        detail.setPurchaseOrderDetailId(orderDetailId);
        detail.setMaterialId(orderDetailId + 100);
        detail.setArrivalQty(new BigDecimal(qty));
        detail.setUnitPrice(new BigDecimal(price));
        detail.setWarehouseId(30L);
        detail.setInspectAt("N");
        return detail;
    }

    private PurchaseArrivalSaveRequestVO createPayload() {
        PurchaseArrivalDetailSaveRequestVO line = new PurchaseArrivalDetailSaveRequestVO();
        line.setPurchaseOrderDetailId(12L);
        line.setArrivalQty(new BigDecimal("2"));
        line.setUnitPrice(new BigDecimal("1000"));
        return payload(line);
    }

    private PurchaseArrivalSaveRequestVO updatePayload() {
        return payload(updateLine(23L, "1", "500"), updateLine(21L, "8", "1000"));
    }

    private PurchaseArrivalSaveRequestVO payload(PurchaseArrivalDetailSaveRequestVO... lines) {
        PurchaseArrivalSaveRequestVO payload = new PurchaseArrivalSaveRequestVO();
        payload.setArrivalDt(ARRIVAL_DT);
        payload.setSupplierId(20L);
        payload.setTaxType("TAXABLE");
        payload.setVatIncludedAt("N");
        payload.setRemark("after");
        payload.setDetails(new ArrayList<PurchaseArrivalDetailSaveRequestVO>(Arrays.asList(lines)));
        return payload;
    }

    private PurchaseArrivalDetailSaveRequestVO updateLine(Long arrivalDetailId, String qty, String price) {
        PurchaseArrivalDetailSaveRequestVO line = new PurchaseArrivalDetailSaveRequestVO();
        line.setPurchaseArrivalDetailId(arrivalDetailId);
        line.setArrivalQty(new BigDecimal(qty));
        line.setUnitPrice(new BigDecimal(price));
        return line;
    }
}
