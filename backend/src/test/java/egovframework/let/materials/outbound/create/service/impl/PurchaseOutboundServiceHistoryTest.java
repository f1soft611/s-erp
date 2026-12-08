package egovframework.let.materials.outbound.create.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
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

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.co.master.location.service.LocationService;
import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.materials.common.DecimalPolicyTestSupport;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundDetailSaveRequestVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundDetailVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundLotRefVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundRequestRowVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundSaveRequestVO;
import egovframework.let.materials.outbound.create.domain.model.PurchaseOutboundVO;
import egovframework.let.materials.outbound.create.domain.repository.PurchaseOutboundDAO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

/** 자재출고 등록·수정·취소가 업무 변경 이력 공통 서비스를 올바른 인자로 호출하는지 확인한다. */
class PurchaseOutboundServiceHistoryTest {

    private static final Long TENANT = 1L;
    private static final String USER = "user01";
    private static final LocalDate OUTBOUND_DT = LocalDate.of(2026, 11, 25);

    private final PurchaseOutboundDAO dao = mock(PurchaseOutboundDAO.class);
    private final IdSequenceService idSequenceService = mock(IdSequenceService.class);
    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private PurchaseOutboundServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        service = new PurchaseOutboundServiceImpl(dao, idSequenceService, DecimalPolicyTestSupport.policyService(),
                history, mock(LocationService.class), mock(PurchaseOutboundStockRecorder.class));
        when(dao.selectOutbounderId(anyMap())).thenReturn(7L);
        PurchaseOutboundLotRefVO lot = new PurchaseOutboundLotRefVO();
        lot.setLotId(900L);
        lot.setMaterialId(101L);
        lot.setLotNo("L-900");
        when(dao.selectLotRef(anyMap())).thenReturn(lot);
        when(dao.existsWarehouse(anyMap())).thenReturn(true);
        when(dao.lockRequestRows(anyMap())).thenReturn(Arrays.asList(400L));
        when(dao.selectRequestRows(anyMap())).thenReturn(Arrays.asList(requestRow(400L, "10", "4", "N")));
        when(dao.insertOutboundHeader(anyMap())).thenReturn(200L);
        when(dao.insertOutboundDetail(anyMap())).thenReturn(500L);
        when(dao.selectOutboundForUpdate(anyMap())).thenReturn(new PurchaseOutboundVO());
        when(dao.updateOutboundHeader(anyMap())).thenReturn(1);
        when(dao.updateOutboundDetail(anyMap())).thenReturn(1);
        when(dao.cancelOutboundHeader(anyMap())).thenReturn(1);
        when(idSequenceService.nextValueInNewTransaction("MATERIAL_OUTBOUND_NO", "1", "20261125")).thenReturn(1L);
    }

    @Test
    void createRecordsTheSavedOutboundWithItsNumber() throws Exception {
        PurchaseOutboundVO saved = outbound("MO-20261125-0001", "Y");
        when(dao.selectOutbound(anyMap())).thenReturn(saved);
        when(dao.selectOutboundDetails(anyMap())).thenReturn(new ArrayList<PurchaseOutboundDetailVO>());

        PurchaseOutboundVO result = service.createOutbound(TENANT, USER, payload(newDetail(400L, "6")));

        assertThat(result).isSameAs(saved);
        verify(history).recordCreate(eq(ChangeDoc.PURCHASE_OUTBOUND), eq(TENANT), eq(USER), eq(200L),
                eq("MO-20261125-0001"), same(saved));
    }

    @Test
    void createDoesNotRecordWhenTheRemainderIsExceeded() throws Exception {
        assertThatThrownBy(() -> service.createOutbound(TENANT, USER, payload(newDetail(400L, "7"))))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(history);
    }

    @Test
    void updateRecordsBeforeReadBeforeWritesAndAfterReadAtTheEnd() throws Exception {
        PurchaseOutboundVO before = outbound("MO-20261125-0001", "Y");
        PurchaseOutboundVO after = outbound("MO-20261125-0001", "Y");
        when(dao.selectOutbound(anyMap())).thenReturn(before, after);
        when(dao.selectOutboundDetails(anyMap())).thenReturn(Arrays.asList(storedDetail(500L, 1, 400L, "6")));

        PurchaseOutboundVO result = service.updateOutbound(TENANT, USER, 200L,
                payload(existingDetail(500L, 400L, "5")));

        assertThat(result).isSameAs(after);
        verify(history).recordUpdate(eq(ChangeDoc.PURCHASE_OUTBOUND), eq(TENANT), eq(USER), eq(200L),
                eq("MO-20261125-0001"), same(before), same(after));
    }

    @Test
    void updateDoesNotRecordWhenTheRequestRowIsClosed() throws Exception {
        when(dao.selectOutboundDetails(anyMap())).thenReturn(Arrays.asList(storedDetail(500L, 1, 400L, "6")));
        when(dao.selectRequestRows(anyMap())).thenReturn(Arrays.asList(requestRow(400L, "10", "0", "Y")));

        assertThatThrownBy(() -> service.updateOutbound(TENANT, USER, 200L,
                payload(existingDetail(500L, 400L, "5")))).isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(history);
    }

    @Test
    void cancelIsRecordedAsAnUpdateFromActiveToCanceled() throws Exception {
        PurchaseOutboundVO before = outbound("MO-20261125-0001", "Y");
        PurchaseOutboundVO canceled = outbound("MO-20261125-0001", "N");
        when(dao.selectOutbound(anyMap())).thenReturn(before, canceled);
        when(dao.selectOutboundDetails(anyMap())).thenReturn(Arrays.asList(storedDetail(500L, 1, 400L, "6")));

        service.cancelOutbound(TENANT, USER, 200L);

        verify(history).recordUpdate(eq(ChangeDoc.PURCHASE_OUTBOUND), eq(TENANT), eq(USER), eq(200L),
                eq("MO-20261125-0001"), same(before), same(canceled));
    }

    @Test
    void cancelDoesNotRecordWhenTheRequestRowIsClosed() throws Exception {
        when(dao.selectOutboundDetails(anyMap())).thenReturn(Arrays.asList(storedDetail(500L, 1, 400L, "6")));
        when(dao.selectRequestRows(anyMap())).thenReturn(Arrays.asList(requestRow(400L, "10", "0", "Y")));

        assertThatThrownBy(() -> service.cancelOutbound(TENANT, USER, 200L))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(history);
    }

    private static PurchaseOutboundVO outbound(String outboundNo, String useAt) {
        PurchaseOutboundVO outbound = new PurchaseOutboundVO();
        outbound.setPurchaseOutboundId(200L);
        outbound.setOutboundNo(outboundNo);
        outbound.setUseAt(useAt);
        return outbound;
    }

    private static PurchaseOutboundSaveRequestVO payload(PurchaseOutboundDetailSaveRequestVO detail) {
        PurchaseOutboundSaveRequestVO payload = new PurchaseOutboundSaveRequestVO();
        payload.setOutboundDt(OUTBOUND_DT);
        payload.setDetails(new ArrayList<PurchaseOutboundDetailSaveRequestVO>(Arrays.asList(detail)));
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
}
