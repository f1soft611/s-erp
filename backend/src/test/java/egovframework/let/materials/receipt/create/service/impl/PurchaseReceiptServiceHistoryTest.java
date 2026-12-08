package egovframework.let.materials.receipt.create.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.same;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.materials.arrival.create.domain.model.PurchaseArrivalDetailVO;
import egovframework.let.materials.arrival.create.domain.model.PurchaseArrivalVO;
import egovframework.let.materials.arrival.create.domain.repository.PurchaseArrivalDAO;
import egovframework.let.materials.common.DecimalPolicyTestSupport;
import egovframework.let.materials.lot.domain.model.MaterialLotVO;
import egovframework.let.materials.order.create.domain.repository.PurchaseOrderDAO;
import egovframework.let.materials.receipt.create.domain.model.PurchaseReceiptDetailSaveRequestVO;
import egovframework.let.materials.receipt.create.domain.model.PurchaseReceiptDetailVO;
import egovframework.let.materials.receipt.create.domain.model.PurchaseReceiptInspectionRowVO;
import egovframework.let.materials.receipt.create.domain.model.PurchaseReceiptSaveRequestVO;
import egovframework.let.materials.receipt.create.domain.model.PurchaseReceiptVO;
import egovframework.let.materials.receipt.create.domain.repository.PurchaseReceiptDAO;
import egovframework.let.materials.request.confirm.domain.repository.PurchaseRequestConfirmDAO;
import egovframework.let.materials.request.create.domain.model.PurchaseRequestRequesterVO;
import egovframework.let.materials.request.create.domain.repository.PurchaseRequestDAO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

/** 입고 등록(검사 합격분·무검사 자동)·수정·취소가 업무 변경 이력 공통 서비스를 올바른 인자로 호출하는지 확인한다. */
class PurchaseReceiptServiceHistoryTest {

    private static final Long TENANT = 1L;
    private static final String USER = "user01";
    private static final Long RECEIPT_ID = 900L;
    private static final String RECEIPT_NO = "MI-20261117-0001";
    private static final LocalDate RECEIPT_DT = LocalDate.of(2026, 11, 17);

    private final PurchaseReceiptDAO receiptDAO = mock(PurchaseReceiptDAO.class);
    private final PurchaseArrivalDAO arrivalDAO = mock(PurchaseArrivalDAO.class);
    private final PurchaseOrderDAO orderDAO = mock(PurchaseOrderDAO.class);
    private final PurchaseRequestConfirmDAO confirmDAO = mock(PurchaseRequestConfirmDAO.class);
    private final PurchaseRequestDAO requestDAO = mock(PurchaseRequestDAO.class);
    private final IdSequenceService idSequenceService = mock(IdSequenceService.class);
    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private final PurchaseReceiptStockRecorder stockRecorder = mock(PurchaseReceiptStockRecorder.class);
    private PurchaseReceiptServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        service = new PurchaseReceiptServiceImpl(receiptDAO, arrivalDAO, orderDAO, confirmDAO, requestDAO,
                idSequenceService, DecimalPolicyTestSupport.policyService(), history, stockRecorder, new egovframework.let.co.master.location.service.impl.LocationServiceImpl(org.mockito.Mockito.mock(egovframework.let.co.master.location.domain.repository.LocationDAO.class), DecimalPolicyTestSupport.policyService(), org.mockito.Mockito.mock(SystemChangeHistoryService.class)));
        MaterialLotVO issuedLot = new MaterialLotVO();
        issuedLot.setLotId(77L);
        issuedLot.setLotNo("X000001");
        lenient().when(stockRecorder.issueLot(any(), any(), any(), any(), any(), any())).thenReturn(issuedLot);
        lenient().when(confirmDAO.existsWarehouse(anyMap())).thenReturn(true);
        lenient().when(orderDAO.existsTaxType(anyMap())).thenReturn(true);
        lenient().when(idSequenceService.nextValueInNewTransaction(anyString(), anyString(), anyString())).thenReturn(1L);
        lenient().when(requestDAO.selectRequester(anyMap())).thenReturn(requester());
        lenient().when(receiptDAO.insertReceiptHeader(anyMap())).thenReturn(RECEIPT_ID);
        lenient().when(receiptDAO.insertReceiptDetail(anyMap())).thenReturn(901L);
        lenient().when(receiptDAO.selectReceiptDetails(anyMap())).thenReturn(Arrays.asList(receiptRow(71L, 1, 31L, "3")));
        lenient().when(receiptDAO.selectInspectionRows(anyMap())).thenReturn(Arrays.asList(
                inspectionRow(31L, 21L, "10", "4"), inspectionRow(32L, 22L, "5", "0")));
        lenient().when(receiptDAO.selectReceiptForUpdate(anyMap())).thenReturn(receipt("Y"));
        lenient().when(receiptDAO.updateReceiptHeader(anyMap())).thenReturn(1);
        lenient().when(receiptDAO.updateReceiptDetail(anyMap())).thenReturn(1);
        lenient().when(receiptDAO.deleteReceiptDetail(anyMap())).thenReturn(1);
        lenient().when(receiptDAO.cancelReceiptHeader(anyMap())).thenReturn(1);
    }

    @Test
    void createRecordsTheReceiptMadeFromInspectionRows() throws Exception {
        PurchaseReceiptVO saved = receipt("Y");
        when(receiptDAO.selectReceipt(anyMap())).thenReturn(saved);

        PurchaseReceiptVO result = service.createReceipt(TENANT, USER, request(create(32L, "5", "1000")));

        assertThat(result).isSameAs(saved);
        verify(history).recordCreate(eq(ChangeDoc.PURCHASE_RECEIPT), eq(TENANT), eq(USER), eq(RECEIPT_ID),
                eq(RECEIPT_NO), same(saved));
    }

    @Test
    void createFromArrivalRecordsTheAutomaticReceiptAndSkipsWhenThereIsNothingToReceive() throws Exception {
        PurchaseReceiptVO saved = receipt("Y");
        when(receiptDAO.selectReceipt(anyMap())).thenReturn(saved);
        PurchaseArrivalVO arrival = new PurchaseArrivalVO();
        arrival.setArrivalNo("MP-20261117-0001");
        arrival.setArrivalDt(RECEIPT_DT);
        arrival.setSupplierId(20L);
        arrival.setCurrencyCode("KRW");
        arrival.setTaxType("TAXABLE");
        arrival.setVatIncludedAt("N");
        arrival.setDetails(new ArrayList<PurchaseArrivalDetailVO>(Arrays.asList(arrivalRow(21L, "N"))));

        assertThat(service.createFromArrival(TENANT, USER, 5L, 7L, arrival)).isSameAs(saved);
        verify(history).recordCreate(eq(ChangeDoc.PURCHASE_RECEIPT), eq(TENANT), eq(USER), eq(RECEIPT_ID),
                eq(RECEIPT_NO), same(saved));

        arrival.setDetails(new ArrayList<PurchaseArrivalDetailVO>(Arrays.asList(arrivalRow(23L, "Y"))));
        assertThat(service.createFromArrival(TENANT, USER, 5L, 7L, arrival)).isNull();
        org.mockito.Mockito.verifyNoMoreInteractions(history);
    }

    @Test
    void createDoesNotRecordWhenTheRequestIsInvalidOrSavingFails() throws Exception {
        assertThatThrownBy(() -> service.createReceipt(TENANT, USER, request()))
                .isInstanceOf(RuntimeException.class);
        when(receiptDAO.insertReceiptHeader(anyMap())).thenReturn(null);
        assertThatThrownBy(() -> service.createReceipt(TENANT, USER, request(create(32L, "5", "1000"))))
                .isInstanceOf(IllegalStateException.class);
        verifyNoInteractions(history);
    }

    @Test
    void updateRecordsTheStateBeforeAndAfterTheChange() throws Exception {
        PurchaseReceiptVO before = receipt("Y");
        PurchaseReceiptVO after = receipt("Y");
        when(receiptDAO.selectReceipt(anyMap())).thenReturn(before, after);

        PurchaseReceiptVO result = service.updateReceipt(TENANT, USER, RECEIPT_ID, request(update(71L, "6", "1000")));

        assertThat(result).isSameAs(after);
        verify(history).recordUpdate(eq(ChangeDoc.PURCHASE_RECEIPT), eq(TENANT), eq(USER), eq(RECEIPT_ID),
                eq(RECEIPT_NO), same(before), same(after));
    }

    @Test
    void updateDoesNotRecordWhenAQuantityIsRejectedOrTheHeaderUpdateLosesARace() throws Exception {
        // 검사 행 31의 입고 상한은 6이다(합격 10, 이 입고를 뺀 기입고 4).
        assertThatThrownBy(() -> service.updateReceipt(TENANT, USER, RECEIPT_ID, request(update(71L, "7", "1000"))))
                .isInstanceOf(RuntimeException.class);
        when(receiptDAO.selectReceipt(anyMap())).thenReturn(receipt("Y"));
        when(receiptDAO.updateReceiptHeader(anyMap())).thenReturn(0);
        assertThatThrownBy(() -> service.updateReceipt(TENANT, USER, RECEIPT_ID, request(update(71L, "6", "1000"))))
                .isInstanceOf(RuntimeException.class);
        verifyNoInteractions(history);
    }

    @Test
    void cancelRecordsTheCancellationAsAnUpdate() throws Exception {
        PurchaseReceiptVO before = receipt("Y");
        PurchaseReceiptVO after = receipt("N");
        when(receiptDAO.selectReceipt(anyMap())).thenReturn(before, after);

        PurchaseReceiptVO result = service.cancelReceipt(TENANT, USER, RECEIPT_ID);

        assertThat(result).isSameAs(after);
        verify(history).recordUpdate(eq(ChangeDoc.PURCHASE_RECEIPT), eq(TENANT), eq(USER), eq(RECEIPT_ID),
                eq(RECEIPT_NO), same(before), same(after));
    }

    @Test
    void cancelDoesNotRecordWhenAlreadyCanceledClosedOrTheHeaderUpdateLosesARace() throws Exception {
        when(receiptDAO.selectReceiptForUpdate(anyMap())).thenReturn(receipt("N"));
        assertThatThrownBy(() -> service.cancelReceipt(TENANT, USER, RECEIPT_ID)).isInstanceOf(RuntimeException.class);

        when(receiptDAO.selectReceiptForUpdate(anyMap())).thenReturn(receipt("Y"));
        PurchaseReceiptDetailVO closed = receiptRow(71L, 1, 31L, "3");
        closed.setClosingMonth("202611");
        when(receiptDAO.selectReceiptDetails(anyMap())).thenReturn(Arrays.asList(closed));
        assertThatThrownBy(() -> service.cancelReceipt(TENANT, USER, RECEIPT_ID)).isInstanceOf(RuntimeException.class);

        when(receiptDAO.selectReceiptDetails(anyMap())).thenReturn(Arrays.asList(receiptRow(71L, 1, 31L, "3")));
        when(receiptDAO.selectReceipt(anyMap())).thenReturn(receipt("Y"));
        when(receiptDAO.cancelReceiptHeader(anyMap())).thenReturn(0);
        assertThatThrownBy(() -> service.cancelReceipt(TENANT, USER, RECEIPT_ID)).isInstanceOf(RuntimeException.class);
        verifyNoInteractions(history);
    }

    private static PurchaseRequestRequesterVO requester() {
        PurchaseRequestRequesterVO requester = new PurchaseRequestRequesterVO();
        requester.setUserId(5L);
        requester.setDepartmentId(7L);
        return requester;
    }

    private static PurchaseReceiptVO receipt(String useAt) {
        PurchaseReceiptVO receipt = new PurchaseReceiptVO();
        receipt.setPurchaseReceiptId(RECEIPT_ID);
        receipt.setReceiptNo(RECEIPT_NO);
        receipt.setReceiptDt(RECEIPT_DT);
        receipt.setSupplierId(20L);
        receipt.setCurrencyCode("KRW");
        receipt.setTaxType("TAXABLE");
        receipt.setVatIncludedAt("N");
        receipt.setUseAt(useAt);
        return receipt;
    }

    private static PurchaseReceiptInspectionRowVO inspectionRow(Long id, Long arrivalDetailId, String passQty,
            String receivedQty) {
        PurchaseReceiptInspectionRowVO row = new PurchaseReceiptInspectionRowVO();
        row.setQualityInspectionDetailId(id);
        row.setQualityInspectionId(950L);
        row.setInspectionUseAt("Y");
        row.setInspectionNo("QI-20261117-0001");
        row.setPurchaseArrivalDetailId(arrivalDetailId);
        row.setPurchaseArrivalId(800L);
        row.setArrivalUseAt("Y");
        row.setArrivalNo("MP-20261117-0001");
        row.setSupplierId(20L);
        row.setCurrencyCode("KRW");
        row.setPurchaseOrderDetailId(id - 20);
        row.setMaterialId(id + 100);
        row.setPassQty(new BigDecimal(passQty));
        row.setReceivedQty(new BigDecimal(receivedQty));
        return row;
    }

    private static PurchaseReceiptDetailVO receiptRow(Long id, int lineNo, Long inspectionDetailId, String qty) {
        PurchaseReceiptDetailVO row = new PurchaseReceiptDetailVO();
        row.setPurchaseReceiptDetailId(id);
        row.setLineNo(lineNo);
        row.setPurchaseArrivalDetailId(inspectionDetailId - 10);
        row.setPurchaseArrivalId(800L);
        row.setArrivalActive("Y");
        row.setInspectAt("Y");
        row.setArrivalNo("MP-20261117-0001");
        row.setQualityInspectionDetailId(inspectionDetailId);
        row.setInspectionNo("QI-20261117-0001");
        row.setPurchaseOrderDetailId(inspectionDetailId - 20);
        row.setMaterialId(inspectionDetailId + 100);
        row.setReceiptQty(new BigDecimal(qty));
        row.setUnitPrice(new BigDecimal("1000"));
        row.setWarehouseId(30L);
        return row;
    }

    private static PurchaseArrivalDetailVO arrivalRow(Long id, String inspectAt) {
        PurchaseArrivalDetailVO row = new PurchaseArrivalDetailVO();
        row.setPurchaseArrivalDetailId(id);
        row.setLineNo(1);
        row.setPurchaseOrderDetailId(id - 10);
        row.setMaterialId(id + 100);
        row.setArrivalQty(new BigDecimal("5"));
        row.setUnitPrice(new BigDecimal("1000"));
        row.setSupplyAmt(new BigDecimal("5000"));
        row.setVatAmt(new BigDecimal("500"));
        row.setTotalAmt(new BigDecimal("5500"));
        row.setWarehouseId(30L);
        row.setInspectAt(inspectAt);
        return row;
    }

    private static PurchaseReceiptDetailSaveRequestVO create(Long inspectionDetailId, String qty, String price) {
        PurchaseReceiptDetailSaveRequestVO detail = new PurchaseReceiptDetailSaveRequestVO();
        detail.setQualityInspectionDetailId(inspectionDetailId);
        detail.setReceiptQty(new BigDecimal(qty));
        detail.setUnitPrice(new BigDecimal(price));
        detail.setWarehouseId(30L);
        return detail;
    }

    private static PurchaseReceiptDetailSaveRequestVO update(Long receiptDetailId, String qty, String price) {
        PurchaseReceiptDetailSaveRequestVO detail = new PurchaseReceiptDetailSaveRequestVO();
        detail.setPurchaseReceiptDetailId(receiptDetailId);
        detail.setReceiptQty(new BigDecimal(qty));
        detail.setUnitPrice(new BigDecimal(price));
        detail.setWarehouseId(30L);
        return detail;
    }

    private static PurchaseReceiptSaveRequestVO request(PurchaseReceiptDetailSaveRequestVO... details) {
        PurchaseReceiptSaveRequestVO request = new PurchaseReceiptSaveRequestVO();
        request.setReceiptDt(RECEIPT_DT);
        request.setDetails(new ArrayList<PurchaseReceiptDetailSaveRequestVO>(Arrays.asList(details)));
        return request;
    }
}
