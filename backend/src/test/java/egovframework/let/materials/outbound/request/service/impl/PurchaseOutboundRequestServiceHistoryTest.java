package egovframework.let.materials.outbound.request.service.impl;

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

import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.materials.common.DecimalPolicyTestSupport;
import egovframework.let.materials.outbound.request.domain.model.PurchaseOutboundRequestDetailSaveRequestVO;
import egovframework.let.materials.outbound.request.domain.model.PurchaseOutboundRequestDetailVO;
import egovframework.let.materials.outbound.request.domain.model.PurchaseOutboundRequestSaveRequestVO;
import egovframework.let.materials.outbound.request.domain.model.PurchaseOutboundRequestVO;
import egovframework.let.materials.outbound.request.domain.repository.PurchaseOutboundRequestDAO;
import egovframework.let.materials.request.create.domain.model.PurchaseRequestRequesterVO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

/** 자재출고의뢰 등록·수정·삭제가 업무 변경 이력 공통 서비스를 올바른 인자로 호출하는지 확인한다. */
class PurchaseOutboundRequestServiceHistoryTest {

    private static final Long TENANT = 1L;
    private static final String USER = "user01";

    private final PurchaseOutboundRequestDAO dao = mock(PurchaseOutboundRequestDAO.class);
    private final IdSequenceService idSequenceService = mock(IdSequenceService.class);
    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private PurchaseOutboundRequestServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        service = new PurchaseOutboundRequestServiceImpl(dao, idSequenceService,
                DecimalPolicyTestSupport.policyService(), history);
        PurchaseRequestRequesterVO requester = new PurchaseRequestRequesterVO();
        requester.setUserId(7L);
        requester.setDepartmentId(3L);
        when(dao.selectRequester(anyMap())).thenReturn(requester);
        when(dao.selectMaterialTypeCode(anyMap())).thenReturn("RAW");
        when(dao.existsUseType(anyMap())).thenReturn(true);
        when(dao.existsWarehouse(anyMap())).thenReturn(true);
        when(dao.insertRequestHeader(anyMap())).thenReturn(300L);
        when(dao.insertRequestDetail(anyMap())).thenReturn(400L);
        when(dao.selectRequestForUpdate(anyMap())).thenReturn(new PurchaseOutboundRequestVO());
        when(dao.updateRequestHeader(anyMap())).thenReturn(1);
        when(dao.updateRequestDetail(anyMap())).thenReturn(1);
        when(dao.softDeleteRequestHeader(anyMap())).thenReturn(1);
        when(idSequenceService.nextValue("MATERIAL_OUTBOUND_REQUEST_NO", "1", "20261124")).thenReturn(1L);
    }

    @Test
    void createRecordsTheSavedRequestWithItsNumber() throws Exception {
        PurchaseOutboundRequestVO saved = request("MQ-20261124-0001");
        when(dao.selectRequest(anyMap())).thenReturn(saved);
        when(dao.selectRequestDetails(anyMap())).thenReturn(new ArrayList<PurchaseOutboundRequestDetailVO>());

        PurchaseOutboundRequestVO result = service.createRequest(TENANT, USER, payload(newDetail("10")));

        assertThat(result).isSameAs(saved);
        verify(history).recordCreate(eq(ChangeDoc.PURCHASE_OUTBOUND_REQUEST), eq(TENANT), eq(USER), eq(300L),
                eq("MQ-20261124-0001"), same(saved));
    }

    @Test
    void createDoesNotRecordWhenTheHeaderCannotBeSaved() throws Exception {
        when(dao.insertRequestHeader(anyMap())).thenReturn(null);

        assertThatThrownBy(() -> service.createRequest(TENANT, USER, payload(newDetail("10"))))
                .isInstanceOf(IllegalStateException.class);
        verifyNoInteractions(history);
    }

    @Test
    void updateRecordsBeforeReadBeforeWritesAndAfterReadAtTheEnd() throws Exception {
        PurchaseOutboundRequestVO before = request("MQ-20261124-0001");
        PurchaseOutboundRequestVO after = request("MQ-20261124-0001");
        when(dao.selectRequest(anyMap())).thenReturn(before, after);
        when(dao.selectRequestDetails(anyMap())).thenReturn(Arrays.asList(stored(400L, "10")));

        PurchaseOutboundRequestVO result = service.updateRequest(TENANT, USER, 300L,
                payload(existingDetail(400L, "12")));

        assertThat(result).isSameAs(after);
        verify(history).recordUpdate(eq(ChangeDoc.PURCHASE_OUTBOUND_REQUEST), eq(TENANT), eq(USER), eq(300L),
                eq("MQ-20261124-0001"), same(before), same(after));
    }

    @Test
    void updateDoesNotRecordWhenTheRowIsLocked() throws Exception {
        PurchaseOutboundRequestDetailVO locked = stored(400L, "10");
        locked.setOutboundQty(new BigDecimal("4"));
        when(dao.selectRequestDetails(anyMap())).thenReturn(Arrays.asList(locked));

        assertThatThrownBy(() -> service.updateRequest(TENANT, USER, 300L, payload(existingDetail(400L, "12"))))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(history);
    }

    @Test
    void deleteRecordsTheStateReadBeforeTheSoftDelete() throws Exception {
        PurchaseOutboundRequestVO before = request("MQ-20261124-0001");
        when(dao.selectRequest(anyMap())).thenReturn(before);
        when(dao.selectRequestDetails(anyMap())).thenReturn(Arrays.asList(stored(400L, "10")));

        service.deleteRequest(TENANT, USER, 300L);

        verify(history).recordDelete(eq(ChangeDoc.PURCHASE_OUTBOUND_REQUEST), eq(TENANT), eq(USER), eq(300L),
                eq("MQ-20261124-0001"), same(before));
    }

    @Test
    void deleteDoesNotRecordWhenTheRequestHasOutboundHistory() throws Exception {
        PurchaseOutboundRequestDetailVO shipped = stored(400L, "10");
        shipped.setOutboundQty(new BigDecimal("2"));
        when(dao.selectRequestDetails(anyMap())).thenReturn(Arrays.asList(shipped));

        assertThatThrownBy(() -> service.deleteRequest(TENANT, USER, 300L))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(history);
    }

    private static PurchaseOutboundRequestVO request(String requestNo) {
        PurchaseOutboundRequestVO request = new PurchaseOutboundRequestVO();
        request.setPurchaseOutboundRequestId(300L);
        request.setRequestNo(requestNo);
        return request;
    }

    private static PurchaseOutboundRequestSaveRequestVO payload(PurchaseOutboundRequestDetailSaveRequestVO detail) {
        PurchaseOutboundRequestSaveRequestVO payload = new PurchaseOutboundRequestSaveRequestVO();
        payload.setRequestDt(LocalDate.of(2026, 11, 24));
        payload.setDetails(new ArrayList<PurchaseOutboundRequestDetailSaveRequestVO>(Arrays.asList(detail)));
        return payload;
    }

    private static PurchaseOutboundRequestDetailSaveRequestVO newDetail(String qty) {
        PurchaseOutboundRequestDetailSaveRequestVO detail = new PurchaseOutboundRequestDetailSaveRequestVO();
        detail.setMaterialId(101L);
        detail.setRequestQty(new BigDecimal(qty));
        detail.setOutRequestDt(LocalDate.of(2026, 11, 25));
        detail.setWarehouseId(5L);
        detail.setUseType("PRODUCTION");
        return detail;
    }

    private static PurchaseOutboundRequestDetailSaveRequestVO existingDetail(Long id, String qty) {
        PurchaseOutboundRequestDetailSaveRequestVO detail = newDetail(qty);
        detail.setPurchaseOutboundRequestDetailId(id);
        return detail;
    }

    private static PurchaseOutboundRequestDetailVO stored(Long id, String qty) {
        PurchaseOutboundRequestDetailVO detail = new PurchaseOutboundRequestDetailVO();
        detail.setPurchaseOutboundRequestDetailId(id);
        detail.setLineNo(1);
        detail.setMaterialId(101L);
        detail.setRequestQty(new BigDecimal(qty));
        detail.setOutRequestDt(LocalDate.of(2026, 11, 25));
        detail.setWarehouseId(5L);
        detail.setUseType("PRODUCTION");
        detail.setCloseAt("N");
        detail.setOutboundQty(BigDecimal.ZERO);
        return detail;
    }
}
