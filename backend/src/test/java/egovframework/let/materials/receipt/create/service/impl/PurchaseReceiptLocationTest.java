package egovframework.let.materials.receipt.create.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.co.master.location.domain.model.LocationVO;
import egovframework.let.co.master.location.domain.repository.LocationDAO;
import egovframework.let.co.master.location.service.impl.LocationServiceImpl;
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
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.policies.service.SystemPolicyService;

/**
 * 입고 Location 규칙(사양서 docs/spec/20261204/20261204_014_창고Location_품목기본위치_상세사양서.md 6.2).
 * WMS 미사용이면 미지정, 사용이면 요청 위치·기본 위치를 쓰고, 미사용 Location은 새로 고른 경우만 거부한다.
 * 규칙은 LocationServiceImpl.resolveInboundLocation이며, DAO만 목으로 두고 실제 규칙을 거친다.
 */
class PurchaseReceiptLocationTest {

    private static final Long TENANT = 1L;
    private static final String USER = "user01";
    private static final Long RECEIPT_ID = 900L;
    private static final Long WAREHOUSE = 30L;
    private static final LocalDate RECEIPT_DT = LocalDate.of(2026, 12, 4);

    private final PurchaseReceiptDAO receiptDAO = mock(PurchaseReceiptDAO.class);
    private final PurchaseArrivalDAO arrivalDAO = mock(PurchaseArrivalDAO.class);
    private final PurchaseOrderDAO orderDAO = mock(PurchaseOrderDAO.class);
    private final PurchaseRequestConfirmDAO confirmDAO = mock(PurchaseRequestConfirmDAO.class);
    private final PurchaseRequestDAO requestDAO = mock(PurchaseRequestDAO.class);
    private final IdSequenceService idSequenceService = mock(IdSequenceService.class);
    private final PurchaseReceiptStockRecorder stockRecorder = mock(PurchaseReceiptStockRecorder.class);
    private final LocationDAO locationDAO = mock(LocationDAO.class);
    private SystemPolicyService policy;
    private PurchaseReceiptServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        policy = DecimalPolicyTestSupport.policyService();
        when(policy.isWarehouseLocationEnabled(TENANT)).thenReturn(true);
        LocationServiceImpl locationService = new LocationServiceImpl(locationDAO, policy,
                mock(SystemChangeHistoryService.class));
        service = new PurchaseReceiptServiceImpl(receiptDAO, arrivalDAO, orderDAO, confirmDAO, requestDAO,
                idSequenceService, policy, mock(SystemChangeHistoryService.class), stockRecorder, locationService);
        MaterialLotVO lot = new MaterialLotVO();
        lot.setLotId(77L);
        lot.setLotNo("X000001");
        when(stockRecorder.issueLot(any(), any(), any(), any(), any(), any())).thenReturn(lot);
        when(confirmDAO.existsWarehouse(anyMap())).thenReturn(true);
        when(orderDAO.existsTaxType(anyMap())).thenReturn(true);
        when(idSequenceService.nextValueInNewTransaction(anyString(), anyString(), anyString())).thenReturn(1L);
        PurchaseRequestRequesterVO requester = new PurchaseRequestRequesterVO();
        requester.setUserId(5L);
        requester.setDepartmentId(7L);
        when(requestDAO.selectRequester(anyMap())).thenReturn(requester);
        when(receiptDAO.insertReceiptHeader(anyMap())).thenReturn(RECEIPT_ID);
        when(receiptDAO.insertReceiptDetail(anyMap())).thenReturn(901L);
        when(receiptDAO.selectReceipt(anyMap())).thenReturn(new PurchaseReceiptVO());
        when(receiptDAO.selectReceiptDetails(anyMap())).thenReturn(new ArrayList<PurchaseReceiptDetailVO>());
        when(receiptDAO.selectInspectionRows(anyMap())).thenReturn(Arrays.asList(inspectionRow(31L)));
        when(receiptDAO.selectReceiptForUpdate(anyMap())).thenReturn(locked());
        when(receiptDAO.updateReceiptHeader(anyMap())).thenReturn(1);
        when(receiptDAO.updateReceiptDetail(anyMap())).thenReturn(1);
        when(locationDAO.selectLocationByCode(code("A-01"))).thenReturn(location("A-01", "Y"));
        when(locationDAO.selectLocationByCode(code("B-01"))).thenReturn(location("B-01", "Y"));
        when(locationDAO.selectLocationByCode(code("OLD"))).thenReturn(location("OLD", "N"));
    }

    // ---- 등록 ----

    @Test
    void wmsOffAlwaysStoresUnassigned() throws Exception {
        when(policy.isWarehouseLocationEnabled(TENANT)).thenReturn(false);

        service.createReceipt(TENANT, USER, request(create("A-01")));

        assertThat(insertedDetail()).containsEntry("locationCode", "");
        verify(stockRecorder).recordReceipt(eq(TENANT), eq(USER), eq(RECEIPT_ID), any(), eq(RECEIPT_DT), eq(901L), eq(131L),
                eq(WAREHOUSE), eq(""), any(), eq(77L));
        verifyNoInteractions(locationDAO);
    }

    @Test
    void wmsOnStoresTheRequestedLocationAndPostsStockThere() throws Exception {
        service.createReceipt(TENANT, USER, request(create(" A-01 ")));

        assertThat(insertedDetail()).containsEntry("locationCode", "A-01");
        verify(stockRecorder).recordReceipt(eq(TENANT), eq(USER), eq(RECEIPT_ID), any(), eq(RECEIPT_DT), eq(901L), eq(131L),
                eq(WAREHOUSE), eq("A-01"), any(), eq(77L));
    }

    @Test
    void missingLocationFallsBackToTheItemDefaultAndEmptyMeansUnassigned() throws Exception {
        when(locationDAO.selectDefaultLocationCode(argThat(p -> p != null && Long.valueOf(131L).equals(p.get("materialId"))
                && WAREHOUSE.equals(p.get("warehouseId"))))).thenReturn("B-01");
        service.createReceipt(TENANT, USER, request(create(null)));
        assertThat(insertedDetail()).containsEntry("locationCode", "B-01");

        service.createReceipt(TENANT, USER, request(create("")));
        ArgumentCaptor<Map<String, Object>> details = mapCaptor();
        verify(receiptDAO, org.mockito.Mockito.times(2)).insertReceiptDetail(details.capture());
        assertThat(details.getAllValues().get(1)).containsEntry("locationCode", "");
    }

    @Test
    void unknownOrUnusedLocationsAreRejectedForNewRows() {
        assertBadRequest(() -> service.createReceipt(TENANT, USER, request(create("Z-99"))), "선택한 창고의 Location이 아닙니다");
        assertBadRequest(() -> service.createReceipt(TENANT, USER, request(create("OLD"))), "미사용 Location에는 입고할 수 없습니다");
    }

    @Test
    void automaticReceiptFromArrivalUsesTheArrivalRowLocation() throws Exception {
        // 가입고 저장 때 정해진 입고 예정 Location을 그대로 쓴다(기본 위치를 다시 찾지 않는다).
        service.createFromArrival(TENANT, USER, 5L, 7L, arrival());

        assertThat(insertedDetail()).containsEntry("locationCode", "B-01");
        verify(stockRecorder).recordReceipt(eq(TENANT), eq(USER), eq(RECEIPT_ID), any(), eq(RECEIPT_DT), eq(901L), eq(500L),
                eq(WAREHOUSE), eq("B-01"), any(), eq(77L));
        verify(locationDAO, never()).selectDefaultLocationCode(anyMap());
    }

    @Test
    void automaticReceiptIsUnassignedWhenWmsIsOff() throws Exception {
        when(policy.isWarehouseLocationEnabled(TENANT)).thenReturn(false);

        service.createFromArrival(TENANT, USER, 5L, 7L, arrival());

        assertThat(insertedDetail()).containsEntry("locationCode", "");
    }

    // ---- 수정 ----

    @Test
    void anExistingRowOnAnUnusedLocationCanStillBeCorrectedIncludingMoreQuantity() throws Exception {
        when(receiptDAO.selectReceiptDetails(anyMap())).thenReturn(Arrays.asList(receiptRow("OLD", "3")));

        service.updateReceipt(TENANT, USER, RECEIPT_ID, request(update("OLD", "5")));

        assertThat(updatedDetail()).containsEntry("locationCode", "OLD");
        verify(stockRecorder).repostDetail(TENANT, USER, RECEIPT_ID, "MI-20261204-0001", RECEIPT_DT, 71L, 131L, WAREHOUSE,
                "OLD", new BigDecimal("5"));
    }

    @Test
    void movingARowOntoAnUnusedLocationIsRejected() throws Exception {
        when(receiptDAO.selectReceiptDetails(anyMap())).thenReturn(Arrays.asList(receiptRow("A-01", "3")));

        assertBadRequest(() -> service.updateReceipt(TENANT, USER, RECEIPT_ID, request(update("OLD", "3"))),
                "미사용 Location에는 입고할 수 없습니다");
        verify(receiptDAO, never()).updateReceiptDetail(anyMap());
    }

    @Test
    void changingOnlyTheLocationRepostsTheStockToTheNewLocation() throws Exception {
        when(receiptDAO.selectReceiptDetails(anyMap())).thenReturn(Arrays.asList(receiptRow("A-01", "3")));

        service.updateReceipt(TENANT, USER, RECEIPT_ID, request(update("B-01", "3")));

        assertThat(updatedDetail()).containsEntry("locationCode", "B-01");
        verify(stockRecorder).repostDetail(TENANT, USER, RECEIPT_ID, "MI-20261204-0001", RECEIPT_DT, 71L, 131L, WAREHOUSE,
                "B-01", new BigDecimal("3"));
    }

    @Test
    void omittedLocationKeepsTheExistingValueAndDoesNotRepost() throws Exception {
        when(receiptDAO.selectReceiptDetails(anyMap())).thenReturn(Arrays.asList(receiptRow("OLD", "3")));

        service.updateReceipt(TENANT, USER, RECEIPT_ID, request(update(null, "3")));

        assertThat(updatedDetail()).containsEntry("locationCode", "OLD");
        verify(stockRecorder, never()).repostDetail(any(), any(), any(), any(), any(), any(), any(), any(), any(), any());
        verify(locationDAO, never()).selectDefaultLocationCode(anyMap());
    }

    // ---- helpers ----

    private Map<String, Object> insertedDetail() throws Exception {
        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(receiptDAO).insertReceiptDetail(captor.capture());
        return captor.getValue();
    }

    private Map<String, Object> updatedDetail() throws Exception {
        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(receiptDAO).updateReceiptDetail(captor.capture());
        return captor.getValue();
    }

    private static LocationVO location(String code, String useAt) {
        LocationVO vo = new LocationVO();
        vo.setWarehouseId(WAREHOUSE);
        vo.setLocationCode(code);
        vo.setLocationName(code + " 이름");
        vo.setSystemAt("N");
        vo.setUseAt(useAt);
        return vo;
    }

    private static PurchaseReceiptVO locked() {
        PurchaseReceiptVO locked = new PurchaseReceiptVO();
        locked.setPurchaseReceiptId(RECEIPT_ID);
        locked.setReceiptNo("MI-20261204-0001");
        locked.setReceiptDt(RECEIPT_DT);
        locked.setSupplierId(20L);
        locked.setCurrencyCode("KRW");
        locked.setTaxType("TAXABLE");
        locked.setVatIncludedAt("N");
        locked.setUseAt("Y");
        return locked;
    }

    private static PurchaseReceiptInspectionRowVO inspectionRow(Long id) {
        PurchaseReceiptInspectionRowVO row = new PurchaseReceiptInspectionRowVO();
        row.setQualityInspectionDetailId(id);
        row.setQualityInspectionId(950L);
        row.setInspectionUseAt("Y");
        row.setInspectionNo("QI-20261204-0001");
        row.setPurchaseArrivalDetailId(21L);
        row.setPurchaseArrivalId(800L);
        row.setArrivalUseAt("Y");
        row.setArrivalNo("MP-20261204-0001");
        row.setSupplierId(20L);
        row.setCurrencyCode("KRW");
        row.setPurchaseOrderDetailId(11L);
        row.setMaterialId(131L);
        row.setPassQty(new BigDecimal("100"));
        row.setReceivedQty(BigDecimal.ZERO);
        return row;
    }

    private static PurchaseReceiptDetailVO receiptRow(String locationCode, String qty) {
        PurchaseReceiptDetailVO row = new PurchaseReceiptDetailVO();
        row.setPurchaseReceiptDetailId(71L);
        row.setLineNo(1);
        row.setPurchaseArrivalDetailId(21L);
        row.setPurchaseArrivalId(800L);
        row.setArrivalActive("Y");
        row.setInspectAt("Y");
        row.setArrivalNo("MP-20261204-0001");
        row.setQualityInspectionDetailId(31L);
        row.setInspectionNo("QI-20261204-0001");
        row.setPurchaseOrderDetailId(11L);
        row.setMaterialId(131L);
        row.setReceiptQty(new BigDecimal(qty));
        row.setUnitPrice(new BigDecimal("1000"));
        row.setWarehouseId(WAREHOUSE);
        row.setLocationCode(locationCode);
        return row;
    }

    private static PurchaseReceiptDetailSaveRequestVO create(String locationCode) {
        PurchaseReceiptDetailSaveRequestVO detail = new PurchaseReceiptDetailSaveRequestVO();
        detail.setQualityInspectionDetailId(31L);
        detail.setReceiptQty(new BigDecimal("5"));
        detail.setUnitPrice(new BigDecimal("1000"));
        detail.setWarehouseId(WAREHOUSE);
        detail.setLocationCode(locationCode);
        return detail;
    }

    private static PurchaseReceiptDetailSaveRequestVO update(String locationCode, String qty) {
        PurchaseReceiptDetailSaveRequestVO detail = new PurchaseReceiptDetailSaveRequestVO();
        detail.setPurchaseReceiptDetailId(71L);
        detail.setReceiptQty(new BigDecimal(qty));
        detail.setUnitPrice(new BigDecimal("1000"));
        detail.setWarehouseId(WAREHOUSE);
        detail.setLocationCode(locationCode);
        return detail;
    }

    private static PurchaseReceiptSaveRequestVO request(PurchaseReceiptDetailSaveRequestVO... details) {
        PurchaseReceiptSaveRequestVO request = new PurchaseReceiptSaveRequestVO();
        request.setReceiptDt(RECEIPT_DT);
        request.setDetails(new ArrayList<PurchaseReceiptDetailSaveRequestVO>(Arrays.asList(details)));
        return request;
    }

    private static PurchaseArrivalVO arrival() {
        PurchaseArrivalDetailVO detail = new PurchaseArrivalDetailVO();
        detail.setPurchaseArrivalDetailId(41L);
        detail.setInspectAt("N");
        detail.setPurchaseOrderDetailId(12L);
        detail.setMaterialId(500L);
        detail.setArrivalQty(new BigDecimal("4"));
        detail.setUnitPrice(new BigDecimal("1000"));
        detail.setSupplyAmt(new BigDecimal("4000"));
        detail.setVatAmt(new BigDecimal("400"));
        detail.setTotalAmt(new BigDecimal("4400"));
        detail.setWarehouseId(WAREHOUSE);
        detail.setLocationCode("B-01");
        PurchaseArrivalVO arrival = new PurchaseArrivalVO();
        arrival.setArrivalNo("MP-20261204-0002");
        arrival.setArrivalDt(RECEIPT_DT);
        arrival.setSupplierId(20L);
        arrival.setCurrencyCode("KRW");
        arrival.setTaxType("TAXABLE");
        arrival.setVatIncludedAt("N");
        arrival.setDetails(new ArrayList<PurchaseArrivalDetailVO>(Arrays.asList(detail)));
        return arrival;
    }

    private static Map<String, Object> code(String locationCode) {
        return argThat(p -> p != null && locationCode.equals(p.get("locationCode")) && WAREHOUSE.equals(p.get("warehouseId")));
    }

    @SuppressWarnings("unchecked")
    private static ArgumentCaptor<Map<String, Object>> mapCaptor() {
        return ArgumentCaptor.forClass((Class<Map<String, Object>>) (Class<?>) Map.class);
    }

    private static void assertBadRequest(org.assertj.core.api.ThrowableAssert.ThrowingCallable call, String message) {
        assertThatThrownBy(call).isInstanceOfSatisfying(ResponseStatusException.class, ex -> {
            assertThat(ex.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
            assertThat(ex.getReason()).contains(message);
        });
    }
}
