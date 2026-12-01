package egovframework.let.materials.request.confirm.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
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
import org.mockito.ArgumentCaptor;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.co.master.itempartnerprice.service.ItemPriceLookupService;
import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.materials.common.DecimalPolicyTestSupport;
import egovframework.let.materials.request.confirm.domain.model.PurchaseConfirmVO;
import egovframework.let.materials.request.confirm.domain.model.PurchaseRequestConfirmDetailRequestVO;
import egovframework.let.materials.request.confirm.domain.model.PurchaseRequestConfirmDetailVO;
import egovframework.let.materials.request.confirm.domain.model.PurchaseRequestConfirmRequestVO;
import egovframework.let.materials.request.confirm.domain.model.PurchaseRequestDetailLockVO;
import egovframework.let.materials.request.confirm.domain.model.PurchaseRequestOrderCloseDetailVO;
import egovframework.let.materials.request.confirm.domain.model.PurchaseRequestOrderCloseRequestVO;
import egovframework.let.materials.request.confirm.domain.repository.PurchaseRequestConfirmDAO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

/** 구매요청확정의 확정·발주대기 마감·확정 취소가 업무 변경 이력 공통 서비스를 올바른 인자로 호출하는지 확인한다. */
class PurchaseRequestConfirmServiceHistoryTest {

    private static final Long TENANT = 1L;
    private static final String USER = "user01";
    private static final Long CONFIRM_ID = 900L;
    private static final String CONFIRM_NO = "MC-20261112-0003";

    private final PurchaseRequestConfirmDAO dao = mock(PurchaseRequestConfirmDAO.class);
    private final IdSequenceService idSequenceService = mock(IdSequenceService.class);
    private final ItemPriceLookupService priceLookupService = mock(ItemPriceLookupService.class);
    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private PurchaseRequestConfirmServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        service = new PurchaseRequestConfirmServiceImpl(dao, idSequenceService, priceLookupService,
                DecimalPolicyTestSupport.policyService(), history);
        when(dao.selectDetailLocksForUpdate(anyMap())).thenReturn(Arrays.asList(lock(51L, 5L), lock(61L, 6L)));
        when(dao.selectDetailsByConfirm(anyMap())).thenReturn(Arrays.asList(stored(5L, 51L), stored(6L, 61L)));
        when(dao.selectConfirm(anyMap())).thenReturn(storedConfirm());
        when(dao.selectConfirmUseAtForUpdate(anyMap())).thenReturn("Y");
        when(dao.selectRequestIdsByConfirm(anyMap())).thenReturn(Arrays.asList(5L, 6L));
        when(dao.selectUserId(anyMap())).thenReturn(7L);
        when(dao.existsWarehouse(anyMap())).thenReturn(true);
        when(dao.existsOrderType(anyMap())).thenReturn(true);
        when(dao.existsTaxType(anyMap())).thenReturn(true);
        when(dao.existsSupplier(anyMap())).thenReturn(true);
        when(dao.insertConfirmHeader(anyMap())).thenReturn(CONFIRM_ID);
        when(dao.updateDetailConfirm(anyMap())).thenReturn(1);
        when(dao.cancelConfirmHeader(anyMap())).thenReturn(1);
        when(idSequenceService.nextValue("MATERIAL_CONFIRM_NO", "1", "20261112")).thenReturn(3L);
    }

    @Test
    void createRecordsCreateWithConfirmNo() throws Exception {
        PurchaseConfirmVO created = service.createConfirm(TENANT, USER, payload(line(51L), line(61L)));

        ArgumentCaptor<Object> after = ArgumentCaptor.forClass(Object.class);
        verify(history).recordCreate(eq(ChangeDoc.PURCHASE_CONFIRM), eq(TENANT), eq(USER), eq(CONFIRM_ID),
                eq(CONFIRM_NO), after.capture());
        assertThat(after.getValue()).isSameAs(created);
    }

    @Test
    void orderCloseRecordsUpdateWithBeforeAndAfter() throws Exception {
        service.saveOrderClose(TENANT, USER, CONFIRM_ID, close(61L, "Y"));

        verify(history).recordUpdate(eq(ChangeDoc.PURCHASE_CONFIRM), eq(TENANT), eq(USER), eq(CONFIRM_ID),
                eq(CONFIRM_NO), any(PurchaseConfirmVO.class), any(PurchaseConfirmVO.class));
    }

    @Test
    void cancelIsRecordedAsUpdateBecauseTheHeaderOnlyBecomesUnused() throws Exception {
        service.cancelConfirm(TENANT, USER, CONFIRM_ID);

        verify(history).recordUpdate(eq(ChangeDoc.PURCHASE_CONFIRM), eq(TENANT), eq(USER), eq(CONFIRM_ID),
                eq(CONFIRM_NO), any(PurchaseConfirmVO.class), any(PurchaseConfirmVO.class));
    }

    @Test
    void failedWritesRecordNothing() throws Exception {
        when(dao.cancelConfirmHeader(anyMap())).thenReturn(0);
        assertThatThrownBy(() -> service.cancelConfirm(TENANT, USER, CONFIRM_ID))
                .isInstanceOf(ResponseStatusException.class);

        assertThatThrownBy(() -> service.saveOrderClose(TENANT, USER, CONFIRM_ID, close(52L, "Y")))
                .isInstanceOf(ResponseStatusException.class);

        when(dao.existsSupplier(anyMap())).thenReturn(false);
        assertThatThrownBy(() -> service.createConfirm(TENANT, USER, payload(line(51L), line(61L))))
                .isInstanceOf(ResponseStatusException.class);

        verifyNoInteractions(history);
    }

    private PurchaseRequestConfirmRequestVO payload(PurchaseRequestConfirmDetailRequestVO... lines) {
        PurchaseRequestConfirmRequestVO payload = new PurchaseRequestConfirmRequestVO();
        payload.setConfirmDt(LocalDate.of(2026, 11, 12));
        payload.setDetails(new ArrayList<PurchaseRequestConfirmDetailRequestVO>(Arrays.asList(lines)));
        return payload;
    }

    private PurchaseRequestConfirmDetailRequestVO line(Long id) {
        PurchaseRequestConfirmDetailRequestVO line = new PurchaseRequestConfirmDetailRequestVO();
        line.setPurchaseRequestDetailId(id);
        line.setConfirmQty(new BigDecimal("1"));
        line.setConfirmDeliveryDt(LocalDate.of(2026, 11, 20));
        line.setWarehouseId(1L);
        line.setOrderType("RAW_MATERIAL");
        line.setSupplierId(4L);
        line.setUnitPrice(new BigDecimal("10"));
        line.setCurrencyCode("KRW");
        return line;
    }

    private PurchaseRequestOrderCloseRequestVO close(Long id, String value) {
        PurchaseRequestOrderCloseDetailVO detail = new PurchaseRequestOrderCloseDetailVO();
        detail.setPurchaseRequestDetailId(id);
        detail.setOrderCloseAt(value);
        PurchaseRequestOrderCloseRequestVO payload = new PurchaseRequestOrderCloseRequestVO();
        payload.setDetails(new ArrayList<PurchaseRequestOrderCloseDetailVO>(Arrays.asList(detail)));
        return payload;
    }

    private PurchaseRequestDetailLockVO lock(Long detailId, Long requestId) {
        PurchaseRequestDetailLockVO lock = new PurchaseRequestDetailLockVO();
        lock.setPurchaseRequestDetailId(detailId);
        lock.setPurchaseRequestId(requestId);
        return lock;
    }

    private PurchaseRequestConfirmDetailVO stored(Long requestId, Long detailId) {
        PurchaseRequestConfirmDetailVO detail = new PurchaseRequestConfirmDetailVO();
        detail.setPurchaseRequestId(requestId);
        detail.setPurchaseRequestDetailId(detailId);
        return detail;
    }

    private PurchaseConfirmVO storedConfirm() {
        PurchaseConfirmVO confirm = new PurchaseConfirmVO();
        confirm.setPurchaseConfirmId(CONFIRM_ID);
        confirm.setTenantId(TENANT);
        confirm.setConfirmNo(CONFIRM_NO);
        confirm.setUseAt("Y");
        return confirm;
    }
}
