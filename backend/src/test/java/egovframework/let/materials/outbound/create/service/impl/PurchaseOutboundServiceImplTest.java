package egovframework.let.materials.outbound.create.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;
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
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.co.master.location.service.LocationService;
import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundDetailSaveRequestVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundDetailVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundLotRefVO;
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

    @Mock
    private LocationService locationService;

    @Mock
    private PurchaseOutboundStockRecorder recorder;

    private PurchaseOutboundServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        MockitoAnnotations.openMocks(this);
        service = new PurchaseOutboundServiceImpl(dao, idSequenceService, DecimalPolicyTestSupport.policyService(), history,
                locationService, recorder);
        when(dao.selectOutbounderId(anyMap())).thenReturn(7L);
        when(dao.selectLotRef(anyMap())).thenAnswer(inv -> {
            Map<String, Object> params = inv.getArgument(0);
            return lotRef((Long) params.get("lotId"), 101L);
        });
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
        when(dao.clearDetailStockKey(anyMap())).thenReturn(1);
        when(dao.deleteOutboundDetail(anyMap())).thenReturn(1);
        when(dao.cancelOutboundHeader(anyMap())).thenReturn(1);
        when(idSequenceService.nextValueInNewTransaction("MATERIAL_OUTBOUND_NO", "1", "20261125")).thenReturn(1L);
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
    void createPostsStockForEachSplitRowOfTheSameRequestItem() throws Exception {
        PurchaseOutboundDetailSaveRequestVO second = newDetail(400L, "3");
        second.setLotId(901L);
        PurchaseOutboundDetailSaveRequestVO first = newDetail(400L, "3");
        when(dao.insertOutboundDetail(anyMap())).thenReturn(500L, 501L);

        service.createOutbound(TENANT, USER, payload(first, second));

        verify(recorder).recordOutbound(eq(TENANT), eq(USER), eq(200L), eq("MO-20261125-0001"), eq(OUTBOUND_DT),
                eq(500L), eq(101L), eq(5L), eq(""), eq(900L), eq(new BigDecimal("3")));
        verify(recorder).recordOutbound(eq(TENANT), eq(USER), eq(200L), eq("MO-20261125-0001"), eq(OUTBOUND_DT),
                eq(501L), eq(101L), eq(5L), eq(""), eq(901L), eq(new BigDecimal("3")));
        ArgumentCaptor<Map<String, Object>> detail = mapCaptor();
        verify(dao, times(2)).insertOutboundDetail(detail.capture());
        assertThat(detail.getAllValues().get(1)).containsEntry("lotId", 901L).containsEntry("lotNo", "L-901")
                .containsEntry("locationCode", "");
    }

    @Test
    void createRejectsSplitRowsWhoseSumExceedsTheRequestRemainder() throws Exception {
        // 잔량 6, 분할 합계 4 + 3 = 7
        PurchaseOutboundDetailSaveRequestVO second = newDetail(400L, "3");
        second.setLotId(901L);

        assertConflict(() -> service.createOutbound(TENANT, USER, payload(newDetail(400L, "4"), second)));
        verify(dao, never()).insertOutboundHeader(anyMap());
        verifyNoInteractions(recorder);
    }

    @Test
    void createRejectsTheSameRequestWarehouseLocationAndLotTwice() throws Exception {
        assertBadRequest(() -> service.createOutbound(TENANT, USER,
                payload(newDetail(400L, "1"), newDetail(400L, "2"))));
        verifyNoInteractions(recorder);
    }

    @Test
    void createRequiresLotAndRejectsLotOfAnotherMaterial() throws Exception {
        PurchaseOutboundDetailSaveRequestVO noLot = newDetail(400L, "1");
        noLot.setLotId(null);
        assertBadRequest(() -> service.createOutbound(TENANT, USER, payload(noLot)));

        when(dao.selectLotRef(anyMap())).thenReturn(lotRef(900L, 999L));
        assertBadRequest(() -> service.createOutbound(TENANT, USER, payload(newDetail(400L, "1"))));

        when(dao.selectLotRef(anyMap())).thenReturn(null);
        assertBadRequest(() -> service.createOutbound(TENANT, USER, payload(newDetail(400L, "1"))));
        verifyNoInteractions(recorder);
    }

    @Test
    void createPropagatesInsufficientStockAsConflict() throws Exception {
        doThrow(new ResponseStatusException(HttpStatus.CONFLICT, "재고가 부족하여 처리할 수 없습니다."))
                .when(recorder).recordOutbound(anyLong(), anyString(), anyLong(), anyString(), any(LocalDate.class),
                        anyLong(), anyLong(), anyLong(), anyString(), anyLong(), any(BigDecimal.class));

        assertConflict(() -> service.createOutbound(TENANT, USER, payload(newDetail(400L, "1"))));
        verify(history, never()).recordCreate(any(), any(), any(), any(), any(), any());
    }

    @Test
    void createForcesUnassignedLocationWhenWmsIsOffAndChecksLocationWhenOn() throws Exception {
        PurchaseOutboundDetailSaveRequestVO detail = newDetail(400L, "1");
        detail.setLocationCode("A-01");
        service.createOutbound(TENANT, USER, payload(detail));
        verify(recorder).recordOutbound(any(), any(), any(), any(), any(), any(), any(), any(), eq(""), any(), any());

        when(locationService.isWmsEnabled(TENANT)).thenReturn(true);
        assertBadRequest(() -> service.createOutbound(TENANT, USER, payload(detail)));

        when(locationService.findLocation(TENANT, 5L, "A-01")).thenReturn(new egovframework.let.co.master.location.domain.model.LocationVO());
        service.createOutbound(TENANT, USER, payload(detail));
        verify(recorder).recordOutbound(any(), any(), any(), any(), any(), any(), any(), any(), eq("A-01"), any(), any());
    }

    @Test
    void updateReversesTheOldLedgerBeforePostingTheNewValues() throws Exception {
        when(dao.selectOutboundDetails(anyMap())).thenReturn(Arrays.asList(storedDetail(500L, 1, 400L, "6")));

        service.updateOutbound(TENANT, USER, 200L, payload(existingDetail(500L, 400L, "5")));

        InOrder order = inOrder(recorder);
        order.verify(recorder).reverseDetail(TENANT, USER, 500L);
        order.verify(recorder).recordOutbound(eq(TENANT), eq(USER), eq(200L), any(), eq(OUTBOUND_DT), eq(500L),
                eq(101L), eq(5L), eq(""), eq(900L), eq(new BigDecimal("5")));
    }

    @Test
    void updateReversesRemovedAndChangedRowsBeforeAnyNewPost() throws Exception {
        when(dao.lockRequestRows(anyMap())).thenReturn(Arrays.asList(400L, 401L));
        when(dao.selectRequestRows(anyMap())).thenReturn(Arrays.asList(
                requestRow(400L, "10", "0", "N"), requestRow(401L, "5", "0", "N")));
        when(dao.selectOutboundDetails(anyMap())).thenReturn(Arrays.asList(
                storedDetail(500L, 1, 400L, "3"), storedDetail(501L, 2, 401L, "2")));

        // 500 제거, 501 수량 변경, 새 행 추가
        PurchaseOutboundDetailSaveRequestVO added = newDetail(400L, "1");
        service.updateOutbound(TENANT, USER, 200L, payload(existingDetail(501L, 401L, "1"), added));

        InOrder order = inOrder(recorder);
        order.verify(recorder).reverseDetail(TENANT, USER, 500L);
        order.verify(recorder).reverseDetail(TENANT, USER, 501L);
        order.verify(recorder, times(2)).recordOutbound(any(), any(), any(), any(), any(), any(), any(), any(),
                any(), any(), any());
    }

    @Test
    void updateKeepsLedgerWhenNothingAffectingStockChanged() throws Exception {
        PurchaseOutboundVO header = new PurchaseOutboundVO();
        header.setOutboundDt(OUTBOUND_DT);
        header.setOutboundNo("MO-20261125-0001");
        when(dao.selectOutbound(anyMap())).thenReturn(header);
        when(dao.selectOutboundDetails(anyMap())).thenReturn(Arrays.asList(storedDetail(500L, 1, 400L, "6")));

        service.updateOutbound(TENANT, USER, 200L, payload(existingDetail(500L, 400L, "6")));

        verify(recorder).lockStock(eq(TENANT), eq(200L), any());
        verifyNoMoreInteractions(recorder);
    }

    @Test
    void updateRepostsWhenTheOutboundDateChanges() throws Exception {
        PurchaseOutboundVO header = new PurchaseOutboundVO();
        header.setOutboundDt(OUTBOUND_DT.minusDays(1));
        header.setOutboundNo("MO-20261125-0001");
        when(dao.selectOutbound(anyMap())).thenReturn(header);
        when(dao.selectOutboundDetails(anyMap())).thenReturn(Arrays.asList(storedDetail(500L, 1, 400L, "6")));

        service.updateOutbound(TENANT, USER, 200L, payload(existingDetail(500L, 400L, "6")));

        verify(recorder).reverseDetail(TENANT, USER, 500L);
        verify(recorder).recordOutbound(eq(TENANT), eq(USER), eq(200L), eq("MO-20261125-0001"), eq(OUTBOUND_DT),
                eq(500L), eq(101L), eq(5L), eq(""), eq(900L), eq(new BigDecimal("6")));
    }

    @Test
    void updateSwappingLotsBetweenRowsClearsTheStockKeysBeforeUpdatingToAvoidUniqueConflict() throws Exception {
        PurchaseOutboundVO header = new PurchaseOutboundVO();
        header.setOutboundDt(OUTBOUND_DT);
        header.setOutboundNo("MO-20261125-0001");
        when(dao.selectOutbound(anyMap())).thenReturn(header);
        PurchaseOutboundDetailVO first = storedDetail(500L, 1, 400L, "3");
        PurchaseOutboundDetailVO second = storedDetail(501L, 2, 400L, "3");
        second.setLotId(901L);
        when(dao.selectOutboundDetails(anyMap())).thenReturn(Arrays.asList(first, second));
        PurchaseOutboundDetailSaveRequestVO swappedFirst = existingDetail(500L, 400L, "3");
        swappedFirst.setLotId(901L);
        PurchaseOutboundDetailSaveRequestVO swappedSecond = existingDetail(501L, 400L, "3");
        swappedSecond.setLotId(900L);

        service.updateOutbound(TENANT, USER, 200L, payload(swappedFirst, swappedSecond));

        org.mockito.InOrder order = org.mockito.Mockito.inOrder(dao);
        order.verify(dao, org.mockito.Mockito.times(2)).clearDetailStockKey(anyMap());
        order.verify(dao, org.mockito.Mockito.times(2)).updateOutboundDetail(anyMap());
    }

    @Test
    void updateIgnoresLegacyRowsWithoutLotButRequiresLotToChangeThem() throws Exception {
        when(dao.selectOutboundDetails(anyMap())).thenReturn(Arrays.asList(legacyDetail(500L, 1, 400L, "6")));
        PurchaseOutboundDetailSaveRequestVO same = existingDetail(500L, 400L, "6");
        same.setLotId(null);
        same.setLocationCode(null);

        service.updateOutbound(TENANT, USER, 200L, payload(same));
        verify(recorder).lockStock(eq(TENANT), eq(200L), any());
        verifyNoMoreInteractions(recorder);

        PurchaseOutboundDetailSaveRequestVO changedQty = existingDetail(500L, 400L, "5");
        changedQty.setLotId(null);
        assertBadRequest(() -> service.updateOutbound(TENANT, USER, 200L, payload(changedQty)));
        verifyNoMoreInteractions(recorder);
    }

    @Test
    void updateOfLegacyRowWithLotPostsWithoutReversing() throws Exception {
        when(dao.selectOutboundDetails(anyMap())).thenReturn(Arrays.asList(legacyDetail(500L, 1, 400L, "6")));

        service.updateOutbound(TENANT, USER, 200L, payload(existingDetail(500L, 400L, "5")));

        verify(recorder, never()).reverseDetail(any(), any(), any());
        verify(recorder).recordOutbound(eq(TENANT), eq(USER), eq(200L), any(), eq(OUTBOUND_DT), eq(500L), eq(101L),
                eq(5L), eq(""), eq(900L), eq(new BigDecimal("5")));
    }

    @Test
    void updateRejectsRemovingTheLotOfAStoredLotRow() throws Exception {
        when(dao.selectOutboundDetails(anyMap())).thenReturn(Arrays.asList(storedDetail(500L, 1, 400L, "6")));
        PurchaseOutboundDetailSaveRequestVO noLot = existingDetail(500L, 400L, "6");
        noLot.setLotId(null);

        assertBadRequest(() -> service.updateOutbound(TENANT, USER, 200L, payload(noLot)));
        verifyNoInteractions(recorder);
    }

    @Test
    void cancelReversesTheLedgerOfEveryRowBeforeCancelingTheHeader() throws Exception {
        when(dao.selectOutboundDetails(anyMap())).thenReturn(Arrays.asList(
                storedDetail(500L, 1, 400L, "3"), legacyDetail(501L, 2, 400L, "2")));

        service.cancelOutbound(TENANT, USER, 200L);

        InOrder order = inOrder(recorder, dao);
        order.verify(recorder).reverseDetail(TENANT, USER, 500L);
        order.verify(recorder).reverseDetail(TENANT, USER, 501L);
        order.verify(dao).cancelOutboundHeader(anyMap());
    }

    @Test
    void closedRequestRowBlocksCancelWithoutTouchingStock() throws Exception {
        when(dao.selectOutboundDetails(anyMap())).thenReturn(Arrays.asList(storedDetail(500L, 1, 400L, "6")));
        when(dao.selectRequestRows(anyMap())).thenReturn(Arrays.asList(requestRow(400L, "10", "0", "Y")));

        assertConflict(() -> service.cancelOutbound(TENANT, USER, 200L));
        verifyNoInteractions(recorder);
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
        detail.setLotId(900L);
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
        row.setMaterialId(101L);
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
        detail.setLotId(900L);
        detail.setLocationCode("");
        return detail;
    }

    private static PurchaseOutboundDetailVO legacyDetail(Long id, int lineNo, Long requestDetailId, String qty) {
        PurchaseOutboundDetailVO detail = storedDetail(id, lineNo, requestDetailId, qty);
        detail.setLotId(null);
        detail.setLocationCode(null);
        return detail;
    }

    private static PurchaseOutboundLotRefVO lotRef(Long lotId, Long materialId) {
        PurchaseOutboundLotRefVO lot = new PurchaseOutboundLotRefVO();
        lot.setLotId(lotId);
        lot.setMaterialId(materialId);
        lot.setLotNo("L-" + lotId);
        return lot;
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
