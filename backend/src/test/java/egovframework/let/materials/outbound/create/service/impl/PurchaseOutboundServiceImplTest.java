package egovframework.let.materials.outbound.create.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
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

import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundDetailSaveRequestVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundDetailVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundRequestRowVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundSaveRequestVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundVO;
import egovframework.let.materials.outbound.create.domain.repository.PurchaseOutboundDAO;
import egovframework.let.materials.common.DecimalPolicyTestSupport;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

class PurchaseOutboundServiceImplTest {

    private static final Long TENANT = 1L;
    private static final String USER = "user01";
    private static final LocalDate OUTBOUND_DT = LocalDate.of(2026, 11, 25);

    @Mock
    private PurchaseOutboundDAO dao;

    @Mock
    private IdSequenceService idSequenceService;

    @Mock
    private SystemChangeHistoryService history;

    private PurchaseOutboundServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        MockitoAnnotations.openMocks(this);
        service = new PurchaseOutboundServiceImpl(dao, idSequenceService, DecimalPolicyTestSupport.policyService(), history);
        when(dao.selectOutbounderId(anyMap())).thenReturn(7L);
        when(dao.existsWarehouse(anyMap())).thenReturn(true);
        when(dao.lockRequestRows(anyMap())).thenReturn(Arrays.asList(400L));
        when(dao.selectRequestRows(anyMap())).thenReturn(Arrays.asList(requestRow(400L, "10", "4", "N")));
        when(dao.insertOutboundHeader(anyMap())).thenReturn(200L);
        when(dao.insertOutboundDetail(anyMap())).thenReturn(500L);
        when(dao.selectOutbound(anyMap())).thenReturn(new PurchaseOutboundVO());
        when(dao.selectOutboundForUpdate(anyMap())).thenReturn(new PurchaseOutboundVO());
        when(dao.selectOutboundDetails(anyMap())).thenReturn(new ArrayList<PurchaseOutboundDetailVO>());
        when(dao.updateOutboundHeader(anyMap())).thenReturn(1);
        when(dao.updateOutboundDetail(anyMap())).thenReturn(1);
        when(dao.updateDetailLineNo(anyMap())).thenReturn(1);
        when(dao.deleteOutboundDetail(anyMap())).thenReturn(1);
        when(dao.cancelOutboundHeader(anyMap())).thenReturn(1);
        when(idSequenceService.nextValue("MATERIAL_OUTBOUND_NO", "1", "20261125")).thenReturn(1L);
    }

    @Test
    void createGeneratesMoNumberAndUsesLoginUserAsOutbounder() throws Exception {
        service.createOutbound(TENANT, USER, payload(newDetail(400L, "6")));

        ArgumentCaptor<Map<String, Object>> header = mapCaptor();
        verify(dao).insertOutboundHeader(header.capture());
        assertThat(header.getValue())
                .containsEntry("tenantId", TENANT)
                .containsEntry("outboundNo", "MO-20261125-0001")
                .containsEntry("outbounderId", 7L)
                .containsEntry("createdBy", USER);
        ArgumentCaptor<Map<String, Object>> detail = mapCaptor();
        verify(dao).insertOutboundDetail(detail.capture());
        assertThat(detail.getValue()).containsEntry("lineNo", 1)
                .containsEntry("purchaseOutboundRequestDetailId", 400L)
                .containsEntry("warehouseId", 5L);
    }

    @Test
    void createAllowsExactlyTheRemainingQuantityButRejectsMore() throws Exception {
        // 의뢰 10, 기출고 4 -> 잔량 6
        service.createOutbound(TENANT, USER, payload(newDetail(400L, "6")));
        verify(dao).insertOutboundHeader(anyMap());

        assertConflict(() -> service.createOutbound(TENANT, USER, payload(newDetail(400L, "7"))));
    }

    @Test
    void createSumsRowsOfDifferentRequestsAgainstTheirOwnRemainder() throws Exception {
        when(dao.lockRequestRows(anyMap())).thenReturn(Arrays.asList(400L, 401L));
        when(dao.selectRequestRows(anyMap())).thenReturn(Arrays.asList(
                requestRow(400L, "10", "4", "N"), requestRow(401L, "5", "0", "N")));

        service.createOutbound(TENANT, USER, payload(newDetail(400L, "6"), newDetail(401L, "5")));

        verify(dao).insertOutboundHeader(anyMap());
    }

    @Test
    void createRejectsInvalidDetailValues() throws Exception {
        assertBadRequest(() -> service.createOutbound(TENANT, USER, payload(newDetail(400L, "0"))));
        assertBadRequest(() -> service.createOutbound(TENANT, USER, payload(newDetail(400L, "1.234"))));
        PurchaseOutboundDetailSaveRequestVO noWarehouse = newDetail(400L, "1");
        noWarehouse.setWarehouseId(null);
        assertBadRequest(() -> service.createOutbound(TENANT, USER, payload(noWarehouse)));
        assertBadRequest(() -> service.createOutbound(TENANT, USER,
                payload(newDetail(400L, "1"), newDetail(400L, "2"))));
        when(dao.existsWarehouse(anyMap())).thenReturn(false);
        assertBadRequest(() -> service.createOutbound(TENANT, USER, payload(newDetail(400L, "1"))));
        verify(dao, never()).insertOutboundHeader(anyMap());
    }

    @Test
    void createRejectsClosedRequestRow() throws Exception {
        when(dao.selectRequestRows(anyMap())).thenReturn(Arrays.asList(requestRow(400L, "10", "0", "Y")));

        assertConflict(() -> service.createOutbound(TENANT, USER, payload(newDetail(400L, "1"))));
        verify(dao, never()).insertOutboundHeader(anyMap());
    }

    @Test
    void createRejectsOutboundDateBeforeRequestedDate() throws Exception {
        PurchaseOutboundSaveRequestVO early = payload(newDetail(400L, "1"));
        early.setOutboundDt(LocalDate.of(2026, 11, 24));

        assertBadRequest(() -> service.createOutbound(TENANT, USER, early));
    }

    @Test
    void createReportsNotFoundWhenRequestRowIsMissingOrCanceled() throws Exception {
        when(dao.lockRequestRows(anyMap())).thenReturn(Collections.<Long>emptyList());

        assertThatThrownBy(() -> service.createOutbound(TENANT, USER, payload(newDetail(400L, "1"))))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void updateExcludesOwnQuantityWhenCheckingRemainder() throws Exception {
        // 이 출고가 6을 출고 중이고 다른 출고는 4 -> 이 행은 최대 6까지 가능
        when(dao.selectOutboundDetails(anyMap())).thenReturn(Arrays.asList(storedDetail(500L, 1, 400L, "6")));

        service.updateOutbound(TENANT, USER, 200L, payload(existingDetail(500L, 400L, "6.00")));
        verify(dao, never()).updateOutboundDetail(anyMap());

        service.updateOutbound(TENANT, USER, 200L, payload(existingDetail(500L, 400L, "5")));
        ArgumentCaptor<Map<String, Object>> changed = mapCaptor();
        verify(dao).updateOutboundDetail(changed.capture());
        assertThat(changed.getValue()).containsEntry("updatedBy", USER);

        ArgumentCaptor<Map<String, Object>> lock = mapCaptor();
        verify(dao, org.mockito.Mockito.atLeastOnce()).selectRequestRows(lock.capture());
        assertThat(lock.getValue()).containsEntry("excludeOutboundId", 200L);

        assertConflict(() -> service.updateOutbound(TENANT, USER, 200L, payload(existingDetail(500L, 400L, "7"))));
    }

    @Test
    void updateRemovesDroppedRowsAndRenumbersTheRest() throws Exception {
        when(dao.lockRequestRows(anyMap())).thenReturn(Arrays.asList(400L, 401L));
        when(dao.selectRequestRows(anyMap())).thenReturn(Arrays.asList(
                requestRow(400L, "10", "0", "N"), requestRow(401L, "5", "0", "N")));
        when(dao.selectOutboundDetails(anyMap())).thenReturn(Arrays.asList(
                storedDetail(500L, 1, 400L, "3"), storedDetail(501L, 2, 401L, "2")));

        service.updateOutbound(TENANT, USER, 200L, payload(existingDetail(501L, 401L, "2")));

        verify(dao).deleteOutboundDetail(anyMap());
        verify(dao).shiftDetailLineNos(anyMap());
        ArgumentCaptor<Map<String, Object>> renumber = mapCaptor();
        verify(dao).updateDetailLineNo(renumber.capture());
        assertThat(renumber.getValue()).containsEntry("lineNo", 1).containsEntry("purchaseOutboundDetailId", 501L);
        verify(dao, never()).updateOutboundDetail(anyMap());
    }

    @Test
    void updateRejectsChangingTheRequestRowOfAnExistingDetail() throws Exception {
        when(dao.lockRequestRows(anyMap())).thenReturn(Arrays.asList(400L, 401L));
        when(dao.selectRequestRows(anyMap())).thenReturn(Arrays.asList(
                requestRow(400L, "10", "0", "N"), requestRow(401L, "5", "0", "N")));
        when(dao.selectOutboundDetails(anyMap())).thenReturn(Arrays.asList(storedDetail(500L, 1, 400L, "6")));

        assertBadRequest(() -> service.updateOutbound(TENANT, USER, 200L, payload(existingDetail(500L, 401L, "1"))));
    }

    @Test
    void updateAndCancelAreRejectedWhenTheRequestRowIsClosed() throws Exception {
        when(dao.selectOutboundDetails(anyMap())).thenReturn(Arrays.asList(storedDetail(500L, 1, 400L, "6")));
        when(dao.selectRequestRows(anyMap())).thenReturn(Arrays.asList(requestRow(400L, "10", "0", "Y")));

        assertConflict(() -> service.updateOutbound(TENANT, USER, 200L, payload(existingDetail(500L, 400L, "5"))));
        assertConflict(() -> service.cancelOutbound(TENANT, USER, 200L));
        verify(dao, never()).cancelOutboundHeader(anyMap());
    }

    @Test
    void cancelMarksHeaderCanceled() throws Exception {
        when(dao.selectOutboundDetails(anyMap())).thenReturn(Arrays.asList(storedDetail(500L, 1, 400L, "6")));

        service.cancelOutbound(TENANT, USER, 200L);

        ArgumentCaptor<Map<String, Object>> params = mapCaptor();
        verify(dao).cancelOutboundHeader(params.capture());
        assertThat(params.getValue()).containsEntry("updatedBy", USER).containsEntry("purchaseOutboundId", 200L);
    }

    @Test
    void cancelReportsNotFoundForMissingOrAlreadyCanceledOutbound() throws Exception {
        when(dao.selectOutboundForUpdate(anyMap())).thenReturn(null);

        assertThatThrownBy(() -> service.cancelOutbound(TENANT, USER, 200L))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void candidatesRejectReversedDateRange() {
        assertBadRequest(() -> service.listCandidates(TENANT, LocalDate.of(2026, 11, 30), LocalDate.of(2026, 11, 1), null));
    }

    private static PurchaseOutboundSaveRequestVO payload(PurchaseOutboundDetailSaveRequestVO... details) {
        PurchaseOutboundSaveRequestVO payload = new PurchaseOutboundSaveRequestVO();
        payload.setOutboundDt(OUTBOUND_DT);
        payload.setRemark(" 비고 ");
        payload.setDetails(new ArrayList<PurchaseOutboundDetailSaveRequestVO>(Arrays.asList(details)));
        return payload;
    }

    private static PurchaseOutboundDetailSaveRequestVO newDetail(Long requestDetailId, String qty) {
        PurchaseOutboundDetailSaveRequestVO detail = new PurchaseOutboundDetailSaveRequestVO();
        detail.setPurchaseOutboundRequestDetailId(requestDetailId);
        detail.setOutboundQty(new BigDecimal(qty));
        detail.setWarehouseId(5L);
        return detail;
    }

    private static PurchaseOutboundDetailSaveRequestVO existingDetail(Long id, Long requestDetailId, String qty) {
        PurchaseOutboundDetailSaveRequestVO detail = newDetail(requestDetailId, qty);
        detail.setPurchaseOutboundDetailId(id);
        return detail;
    }

    private static PurchaseOutboundRequestRowVO requestRow(Long id, String requestQty, String otherQty, String closeAt) {
        PurchaseOutboundRequestRowVO row = new PurchaseOutboundRequestRowVO();
        row.setPurchaseOutboundRequestDetailId(id);
        row.setRequestNo("MQ-20261124-0001");
        row.setLineNo(1);
        row.setRequestQty(new BigDecimal(requestQty));
        row.setOtherOutboundQty(new BigDecimal(otherQty));
        row.setOutRequestDt(LocalDate.of(2026, 11, 25));
        row.setCloseAt(closeAt);
        return row;
    }

    private static PurchaseOutboundDetailVO storedDetail(Long id, int lineNo, Long requestDetailId, String qty) {
        PurchaseOutboundDetailVO detail = new PurchaseOutboundDetailVO();
        detail.setPurchaseOutboundDetailId(id);
        detail.setLineNo(lineNo);
        detail.setPurchaseOutboundRequestDetailId(requestDetailId);
        detail.setOutboundQty(new BigDecimal(qty));
        detail.setWarehouseId(5L);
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
