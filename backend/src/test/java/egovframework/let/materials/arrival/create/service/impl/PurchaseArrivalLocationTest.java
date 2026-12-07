package egovframework.let.materials.arrival.create.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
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
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.policies.service.SystemPolicyService;

/**
 * 가입고 입고 예정 Location(사양서 docs/spec/20261204/20261204_014_창고Location_품목기본위치_상세사양서.md 6.3).
 * 기본 위치 자동, 요청 위치 검증, WMS 미사용은 미지정, 입고·검사로 잠긴 행은 Location도 바꿀 수 없다.
 */
class PurchaseArrivalLocationTest {

    private static final Long TENANT = 1L;
    private static final String USER = "user01";
    private static final Long ARRIVAL_ID = 800L;
    private static final Long WAREHOUSE = 30L;
    private static final LocalDate ARRIVAL_DT = LocalDate.of(2026, 12, 4);

    private final PurchaseArrivalDAO arrivalDAO = mock(PurchaseArrivalDAO.class);
    private final PurchaseOrderDAO orderDAO = mock(PurchaseOrderDAO.class);
    private final PurchaseRequestConfirmDAO confirmDAO = mock(PurchaseRequestConfirmDAO.class);
    private final PurchaseRequestDAO requestDAO = mock(PurchaseRequestDAO.class);
    private final IdSequenceService idSequenceService = mock(IdSequenceService.class);
    private final PurchaseReceiptService receiptService = mock(PurchaseReceiptService.class);
    private final LocationDAO locationDAO = mock(LocationDAO.class);
    private SystemPolicyService policy;
    private PurchaseArrivalServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        policy = DecimalPolicyTestSupport.policyService();
        when(policy.isWarehouseLocationEnabled(TENANT)).thenReturn(true);
        service = new PurchaseArrivalServiceImpl(arrivalDAO, orderDAO, confirmDAO, requestDAO, idSequenceService,
                receiptService, policy, mock(SystemChangeHistoryService.class),
                new LocationServiceImpl(locationDAO, policy, mock(SystemChangeHistoryService.class)));
        when(confirmDAO.existsSupplier(anyMap())).thenReturn(true);
        when(confirmDAO.existsWarehouse(anyMap())).thenReturn(true);
        when(orderDAO.existsTaxType(anyMap())).thenReturn(true);
        PurchaseRequestRequesterVO requester = new PurchaseRequestRequesterVO();
        requester.setUserId(5L);
        requester.setDepartmentId(7L);
        when(requestDAO.selectRequester(anyMap())).thenReturn(requester);
        when(idSequenceService.nextValue(anyString(), anyString(), anyString())).thenReturn(1L);
        List<PurchaseArrivalOrderRowVO> orderRows = Arrays.asList(orderRow(11L));
        when(arrivalDAO.selectOrderRows(anyMap())).thenReturn(orderRows);
        when(arrivalDAO.insertArrivalHeader(anyMap())).thenReturn(ARRIVAL_ID);
        when(arrivalDAO.insertArrivalDetail(anyMap())).thenReturn(801L);
        when(arrivalDAO.selectArrival(anyMap())).thenReturn(new PurchaseArrivalVO());
        when(arrivalDAO.selectArrivalForUpdate(anyMap())).thenReturn(lockedArrival());
        when(arrivalDAO.updateArrivalHeader(anyMap())).thenReturn(1);
        when(arrivalDAO.updateArrivalDetail(anyMap())).thenReturn(1);
        when(locationDAO.selectLocationByCode(code("A-01"))).thenReturn(location("A-01", "Y"));
        when(locationDAO.selectLocationByCode(code("B-01"))).thenReturn(location("B-01", "Y"));
        when(locationDAO.selectLocationByCode(code("OLD"))).thenReturn(location("OLD", "N"));
    }

    @Test
    void createStoresTheRequestedLocation() throws Exception {
        service.createArrival(TENANT, USER, payload(create("A-01")));

        assertThat(insertedDetail()).containsEntry("locationCode", "A-01");
    }

    @Test
    void createFallsBackToTheItemDefaultAndEmptyMeansUnassigned() throws Exception {
        when(locationDAO.selectDefaultLocationCode(argThat(p -> p != null && Long.valueOf(111L).equals(p.get("materialId"))
                && WAREHOUSE.equals(p.get("warehouseId"))))).thenReturn("B-01");
        service.createArrival(TENANT, USER, payload(create(null)));
        assertThat(insertedDetail()).containsEntry("locationCode", "B-01");
    }

    @Test
    void createRejectsUnknownOrUnusedLocations() throws Exception {
        assertBadRequest(() -> service.createArrival(TENANT, USER, payload(create("Z-99"))));
        assertBadRequest(() -> service.createArrival(TENANT, USER, payload(create("OLD"))));
        verify(arrivalDAO, never()).insertArrivalHeader(anyMap());
    }

    @Test
    void wmsOffStoresUnassigned() throws Exception {
        when(policy.isWarehouseLocationEnabled(TENANT)).thenReturn(false);

        service.createArrival(TENANT, USER, payload(create("A-01")));

        assertThat(insertedDetail()).containsEntry("locationCode", "");
        verifyNoInteractions(locationDAO);
    }

    @Test
    void anOpenRowCanMoveToAnotherLocationButNotOntoAnUnusedOne() throws Exception {
        when(arrivalDAO.selectArrivalDetails(anyMap())).thenReturn(Arrays.asList(existing("A-01", null)));

        service.updateArrival(TENANT, USER, ARRIVAL_ID, payload(update("B-01")));
        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(arrivalDAO).updateArrivalDetail(captor.capture());
        assertThat(captor.getValue()).containsEntry("locationCode", "B-01");

        assertBadRequest(() -> service.updateArrival(TENANT, USER, ARRIVAL_ID, payload(update("OLD"))));
    }

    @Test
    void aRowAlreadyOnAnUnusedLocationKeepsItWhenOtherwiseCorrected() throws Exception {
        when(arrivalDAO.selectArrivalDetails(anyMap())).thenReturn(Arrays.asList(existing("OLD", null)));

        service.updateArrival(TENANT, USER, ARRIVAL_ID, payload(update("OLD")));

        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(arrivalDAO).updateArrivalDetail(captor.capture());
        assertThat(captor.getValue()).containsEntry("locationCode", "OLD");
    }

    @Test
    void aRowLockedByAReceiptCannotChangeItsLocation() throws Exception {
        when(arrivalDAO.selectArrivalDetails(anyMap())).thenReturn(Arrays.asList(existing("A-01", "MI-20261204-0001")));

        assertThatThrownBy(() -> service.updateArrival(TENANT, USER, ARRIVAL_ID, payload(update("B-01"))))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatus()).isEqualTo(HttpStatus.CONFLICT));

        // 값을 보내지 않거나 같은 값이면 잠긴 행도 그대로 통과한다(비고만 수정하는 경우 등).
        service.updateArrival(TENANT, USER, ARRIVAL_ID, payload(update(null)));
        service.updateArrival(TENANT, USER, ARRIVAL_ID, payload(update("A-01")));
    }

    // ---- helpers ----

    private Map<String, Object> insertedDetail() throws Exception {
        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(arrivalDAO).insertArrivalDetail(captor.capture());
        return captor.getValue();
    }

    private static Map<String, Object> code(String locationCode) {
        return argThat(p -> p != null && locationCode.equals(p.get("locationCode")) && WAREHOUSE.equals(p.get("warehouseId")));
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

    private static PurchaseArrivalOrderRowVO orderRow(Long id) {
        PurchaseArrivalOrderRowVO row = new PurchaseArrivalOrderRowVO();
        row.setPurchaseOrderDetailId(id);
        row.setOrderUseAt("Y");
        row.setSupplierId(20L);
        row.setCurrencyCode("KRW");
        row.setMaterialId(id + 100);
        row.setOrderQty(new BigDecimal("100"));
        row.setArrivedQty(BigDecimal.ZERO);
        row.setUnitPrice(new BigDecimal("1000"));
        row.setWarehouseId(WAREHOUSE);
        row.setInspectAt("Y");
        row.setReceiptCloseAt("N");
        return row;
    }

    private static PurchaseArrivalVO lockedArrival() {
        PurchaseArrivalVO arrival = new PurchaseArrivalVO();
        arrival.setPurchaseArrivalId(ARRIVAL_ID);
        arrival.setArrivalNo("MP-20261204-0001");
        arrival.setArrivalDt(ARRIVAL_DT);
        arrival.setSupplierId(20L);
        arrival.setCurrencyCode("KRW");
        arrival.setTaxType("TAXABLE");
        arrival.setVatIncludedAt("N");
        arrival.setUseAt("Y");
        return arrival;
    }

    private static PurchaseArrivalDetailVO existing(String locationCode, String receiptNo) {
        PurchaseArrivalDetailVO detail = new PurchaseArrivalDetailVO();
        detail.setPurchaseArrivalDetailId(21L);
        detail.setLineNo(1);
        detail.setPurchaseOrderDetailId(11L);
        detail.setMaterialId(111L);
        detail.setArrivalQty(new BigDecimal("5"));
        detail.setUnitPrice(new BigDecimal("1000"));
        detail.setSupplyAmt(new BigDecimal("5000"));
        detail.setVatAmt(new BigDecimal("500"));
        detail.setTotalAmt(new BigDecimal("5500"));
        detail.setWarehouseId(WAREHOUSE);
        detail.setLocationCode(locationCode);
        detail.setInspectAt("N");
        if (receiptNo != null) {
            detail.setReceiptId(900L);
            detail.setReceiptNo(receiptNo);
        }
        return detail;
    }

    private static PurchaseArrivalSaveRequestVO payload(PurchaseArrivalDetailSaveRequestVO... lines) {
        PurchaseArrivalSaveRequestVO payload = new PurchaseArrivalSaveRequestVO();
        payload.setArrivalDt(ARRIVAL_DT);
        payload.setSupplierId(20L);
        payload.setTaxType("TAXABLE");
        payload.setVatIncludedAt("N");
        payload.setDetails(new ArrayList<PurchaseArrivalDetailSaveRequestVO>(Arrays.asList(lines)));
        return payload;
    }

    private static PurchaseArrivalDetailSaveRequestVO create(String locationCode) {
        PurchaseArrivalDetailSaveRequestVO line = new PurchaseArrivalDetailSaveRequestVO();
        line.setPurchaseOrderDetailId(11L);
        line.setArrivalQty(new BigDecimal("5"));
        line.setUnitPrice(new BigDecimal("1000"));
        line.setLocationCode(locationCode);
        return line;
    }

    private static PurchaseArrivalDetailSaveRequestVO update(String locationCode) {
        PurchaseArrivalDetailSaveRequestVO line = new PurchaseArrivalDetailSaveRequestVO();
        line.setPurchaseArrivalDetailId(21L);
        line.setArrivalQty(new BigDecimal("5"));
        line.setUnitPrice(new BigDecimal("1000"));
        line.setWarehouseId(WAREHOUSE);
        line.setLocationCode(locationCode);
        return line;
    }

    @SuppressWarnings("unchecked")
    private static ArgumentCaptor<Map<String, Object>> mapCaptor() {
        return ArgumentCaptor.forClass((Class<Map<String, Object>>) (Class<?>) Map.class);
    }

    private static void assertBadRequest(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(ResponseStatusException.class,
                ex -> assertThat(ex.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
    }
}
