package egovframework.let.materials.outbound.request.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.materials.outbound.request.domain.model.PurchaseOutboundRequestDetailSaveRequestVO;
import egovframework.let.materials.outbound.request.domain.model.PurchaseOutboundRequestDetailVO;
import egovframework.let.materials.outbound.request.domain.model.PurchaseOutboundRequestSaveRequestVO;
import egovframework.let.materials.outbound.request.domain.model.PurchaseOutboundRequestVO;
import egovframework.let.materials.outbound.request.domain.repository.PurchaseOutboundRequestDAO;
import egovframework.let.materials.request.create.domain.model.PurchaseRequestRequesterVO;
import egovframework.let.materials.common.DecimalPolicyTestSupport;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

class PurchaseOutboundRequestServiceImplTest {

    private static final Long TENANT = 1L;
    private static final String USER = "user01";

    @Mock
    private PurchaseOutboundRequestDAO dao;

    @Mock
    private IdSequenceService idSequenceService;

    @Mock
    private SystemChangeHistoryService history;

    private PurchaseOutboundRequestServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        MockitoAnnotations.openMocks(this);
        service = new PurchaseOutboundRequestServiceImpl(dao, idSequenceService, DecimalPolicyTestSupport.policyService(), history);
        PurchaseRequestRequesterVO requester = new PurchaseRequestRequesterVO();
        requester.setUserId(7L);
        requester.setDepartmentId(3L);
        when(dao.selectRequester(anyMap())).thenReturn(requester);
        when(dao.selectMaterialTypeCode(anyMap())).thenReturn("RAW");
        when(dao.existsUseType(anyMap())).thenReturn(true);
        when(dao.existsWarehouse(anyMap())).thenReturn(true);
        when(dao.insertRequestHeader(anyMap())).thenReturn(300L);
        when(dao.insertRequestDetail(anyMap())).thenReturn(400L);
        when(dao.selectRequest(anyMap())).thenReturn(new PurchaseOutboundRequestVO());
        when(dao.selectRequestForUpdate(anyMap())).thenReturn(new PurchaseOutboundRequestVO());
        when(dao.selectRequestDetails(anyMap())).thenReturn(new ArrayList<PurchaseOutboundRequestDetailVO>());
        when(dao.updateRequestHeader(anyMap())).thenReturn(1);
        when(dao.updateRequestDetail(anyMap())).thenReturn(1);
        when(dao.updateDetailLineNo(anyMap())).thenReturn(1);
        when(dao.deleteRequestDetail(anyMap())).thenReturn(1);
        when(dao.softDeleteRequestHeader(anyMap())).thenReturn(1);
        when(idSequenceService.nextValue("MATERIAL_OUTBOUND_REQUEST_NO", "1", "20261124")).thenReturn(1L);
    }

    @Test
    void createGeneratesMqNumberAndUsesLoginUserAsRequester() throws Exception {
        service.createRequest(TENANT, USER, payload(newDetail(101L, "10")));

        ArgumentCaptor<Map<String, Object>> header = mapCaptor();
        verify(dao).insertRequestHeader(header.capture());
        assertThat(header.getValue())
                .containsEntry("tenantId", TENANT)
                .containsEntry("requestNo", "MQ-20261124-0001")
                .containsEntry("requesterId", 7L)
                .containsEntry("requestDeptId", 3L)
                .containsEntry("createdBy", USER);
        ArgumentCaptor<Map<String, Object>> detail = mapCaptor();
        verify(dao).insertRequestDetail(detail.capture());
        assertThat(detail.getValue()).containsEntry("lineNo", 1).containsEntry("materialId", 101L);
    }

    @Test
    void createRejectsMaterialOutsidePurchasableAccounts() throws Exception {
        when(dao.selectMaterialTypeCode(anyMap())).thenReturn("PRODUCT");

        assertBadRequest(() -> service.createRequest(TENANT, USER, payload(newDetail(101L, "10"))));
        verify(dao, never()).insertRequestHeader(anyMap());
    }

    @Test
    void createRejectsZeroQuantityUnknownUseTypeAndUnusableWarehouse() throws Exception {
        assertBadRequest(() -> service.createRequest(TENANT, USER, payload(newDetail(101L, "0"))));

        when(dao.existsUseType(anyMap())).thenReturn(false);
        assertBadRequest(() -> service.createRequest(TENANT, USER, payload(newDetail(101L, "10"))));

        when(dao.existsUseType(anyMap())).thenReturn(true);
        when(dao.existsWarehouse(anyMap())).thenReturn(false);
        assertBadRequest(() -> service.createRequest(TENANT, USER, payload(newDetail(101L, "10"))));
    }

    @Test
    void updateRejectsChangingRowThatHasOutboundHistory() throws Exception {
        when(dao.selectRequestDetails(anyMap())).thenReturn(Arrays.asList(stored(400L, 1, "10", "4")));
        PurchaseOutboundRequestDetailSaveRequestVO changed = existingDetail(400L, 101L, "12");

        assertConflict(() -> service.updateRequest(TENANT, USER, 300L, payload(changed)));
        verify(dao, never()).updateRequestHeader(anyMap());
        verify(dao, never()).updateRequestDetail(anyMap());
    }

    @Test
    void updateRejectsDeletingRowThatHasOutboundHistory() throws Exception {
        when(dao.selectRequestDetails(anyMap())).thenReturn(Arrays.asList(
                stored(400L, 1, "10", "4"), stored(401L, 2, "5", "0")));

        assertConflict(() -> service.updateRequest(TENANT, USER, 300L,
                payload(existingDetail(401L, 101L, "5"))));
        verify(dao, never()).deleteRequestDetail(anyMap());
    }

    @Test
    void updateRejectsChangingClosedRow() throws Exception {
        PurchaseOutboundRequestDetailVO closed = stored(400L, 1, "10", "0");
        closed.setCloseAt("Y");
        when(dao.selectRequestDetails(anyMap())).thenReturn(Arrays.asList(closed));

        assertConflict(() -> service.updateRequest(TENANT, USER, 300L,
                payload(existingDetail(400L, 101L, "11"))));
    }

    @Test
    void updateKeepsLockedRowValuesAndOnlyRenumbersWhenRowAboveIsDeleted() throws Exception {
        when(dao.selectRequestDetails(anyMap())).thenReturn(Arrays.asList(
                stored(400L, 1, "10", "0"), stored(401L, 2, "5", "2")));

        service.updateRequest(TENANT, USER, 300L, payload(existingDetail(401L, 101L, "5")));

        verify(dao).deleteRequestDetail(anyMap());
        verify(dao).shiftDetailLineNos(anyMap());
        ArgumentCaptor<Map<String, Object>> lineNo = mapCaptor();
        verify(dao).updateDetailLineNo(lineNo.capture());
        assertThat(lineNo.getValue()).containsEntry("lineNo", 1).containsEntry("purchaseOutboundRequestDetailId", 401L);
        verify(dao, never()).updateRequestDetail(anyMap());
    }

    @Test
    void updateChangesUnlockedRowAndStampsUpdater() throws Exception {
        when(dao.selectRequestDetails(anyMap())).thenReturn(Arrays.asList(stored(400L, 1, "10", "0")));

        service.updateRequest(TENANT, USER, 300L, payload(existingDetail(400L, 101L, "12")));

        ArgumentCaptor<Map<String, Object>> detail = mapCaptor();
        verify(dao).updateRequestDetail(detail.capture());
        assertThat(detail.getValue()).containsEntry("updatedBy", USER);
        assertThat((BigDecimal) detail.getValue().get("requestQty")).isEqualByComparingTo("12");
    }

    @Test
    void deleteRejectsRequestWithOutboundHistory() throws Exception {
        when(dao.selectRequestDetails(anyMap())).thenReturn(Arrays.asList(
                stored(400L, 1, "10", "0"), stored(401L, 2, "5", "2")));

        assertConflict(() -> service.deleteRequest(TENANT, USER, 300L));
        verify(dao, never()).softDeleteRequestHeader(anyMap());
    }

    @Test
    void deleteCancelsRequestWithoutOutboundHistory() throws Exception {
        when(dao.selectRequestDetails(anyMap())).thenReturn(Arrays.asList(stored(400L, 1, "10", "0")));

        service.deleteRequest(TENANT, USER, 300L);

        verify(dao, times(1)).softDeleteRequestHeader(anyMap());
    }

    @Test
    void deleteReportsNotFoundForMissingRequest() throws Exception {
        when(dao.selectRequestForUpdate(anyMap())).thenReturn(null);

        assertThatThrownBy(() -> service.deleteRequest(TENANT, USER, 300L))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    private static PurchaseOutboundRequestSaveRequestVO payload(PurchaseOutboundRequestDetailSaveRequestVO... details) {
        PurchaseOutboundRequestSaveRequestVO payload = new PurchaseOutboundRequestSaveRequestVO();
        payload.setRequestDt(LocalDate.of(2026, 11, 24));
        payload.setRemark(" 비고 ");
        payload.setDetails(new ArrayList<PurchaseOutboundRequestDetailSaveRequestVO>(Arrays.asList(details)));
        return payload;
    }

    private static PurchaseOutboundRequestDetailSaveRequestVO newDetail(Long materialId, String qty) {
        PurchaseOutboundRequestDetailSaveRequestVO detail = new PurchaseOutboundRequestDetailSaveRequestVO();
        detail.setMaterialId(materialId);
        detail.setRequestQty(new BigDecimal(qty));
        detail.setOutRequestDt(LocalDate.of(2026, 11, 25));
        detail.setWarehouseId(5L);
        detail.setUseType("PRODUCTION");
        return detail;
    }

    private static PurchaseOutboundRequestDetailSaveRequestVO existingDetail(Long id, Long materialId, String qty) {
        PurchaseOutboundRequestDetailSaveRequestVO detail = newDetail(materialId, qty);
        detail.setPurchaseOutboundRequestDetailId(id);
        return detail;
    }

    private static PurchaseOutboundRequestDetailVO stored(Long id, int lineNo, String qty, String outboundQty) {
        PurchaseOutboundRequestDetailVO detail = new PurchaseOutboundRequestDetailVO();
        detail.setPurchaseOutboundRequestDetailId(id);
        detail.setLineNo(lineNo);
        detail.setMaterialId(101L);
        detail.setRequestQty(new BigDecimal(qty));
        detail.setOutRequestDt(LocalDate.of(2026, 11, 25));
        detail.setWarehouseId(5L);
        detail.setUseType("PRODUCTION");
        detail.setCloseAt("N");
        detail.setOutboundQty(new BigDecimal(outboundQty));
        return detail;
    }

    private static void assertBadRequest(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    private static void assertConflict(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.CONFLICT));
    }

    @SuppressWarnings("unchecked")
    private static ArgumentCaptor<Map<String, Object>> mapCaptor() {
        return (ArgumentCaptor<Map<String, Object>>) (ArgumentCaptor<?>) ArgumentCaptor.forClass(Map.class);
    }
}
