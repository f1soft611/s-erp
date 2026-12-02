package egovframework.let.materials.request.create.service.impl;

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
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.materials.common.DecimalPolicyTestSupport;
import egovframework.let.materials.request.create.domain.model.PurchaseRequestDetailSaveRequestVO;
import egovframework.let.materials.request.create.domain.model.PurchaseRequestDetailVO;
import egovframework.let.materials.request.create.domain.model.PurchaseRequestRequesterVO;
import egovframework.let.materials.request.create.domain.model.PurchaseRequestSaveRequestVO;
import egovframework.let.materials.request.create.domain.model.PurchaseRequestVO;
import egovframework.let.materials.request.create.domain.repository.PurchaseRequestDAO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

/** 구매요청 등록·수정·삭제가 업무 변경 이력 공통 서비스를 올바른 인자로 호출하는지 확인한다. */
class PurchaseRequestServiceHistoryTest {

    private static final Long TENANT = 1L;
    private static final String USER = "user01";
    private static final String REQUEST_NO = "MR-20261112-0001";

    private final PurchaseRequestDAO dao = mock(PurchaseRequestDAO.class);
    private final IdSequenceService idSequenceService = mock(IdSequenceService.class);
    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private PurchaseRequestServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        service = new PurchaseRequestServiceImpl(dao, idSequenceService, DecimalPolicyTestSupport.policyService(),
                history);
        PurchaseRequestRequesterVO requester = new PurchaseRequestRequesterVO();
        requester.setUserId(7L);
        requester.setDepartmentId(3L);
        when(dao.selectRequester(anyMap())).thenReturn(requester);
        when(dao.selectMaterialTypeCode(anyMap())).thenReturn("RAW");
        when(dao.existsUseType(anyMap())).thenReturn(true);
        when(dao.insertRequestHeader(anyMap())).thenReturn(300L);
        when(dao.insertRequestDetail(anyMap())).thenReturn(400L);
        when(dao.selectRequest(anyMap())).thenReturn(storedRequest());
        when(dao.selectRequestForUpdate(anyMap())).thenReturn(storedRequest());
        when(dao.selectRequestDetails(anyMap())).thenReturn(new ArrayList<PurchaseRequestDetailVO>());
        when(dao.updateRequestHeader(anyMap())).thenReturn(1);
        when(dao.updateRequestDetail(anyMap())).thenReturn(1);
        when(dao.deleteRequestDetail(anyMap())).thenReturn(1);
        when(dao.softDeleteRequestHeader(anyMap())).thenReturn(1);
        when(idSequenceService.nextValue("MATERIAL_REQUEST_NO", "1", "20261112")).thenReturn(1L);
    }

    @Test
    void createRecordsCreateWithLoginTenantUserAndRequestNo() throws Exception {
        PurchaseRequestVO created = service.createRequest(TENANT, USER, validPayload());

        ArgumentCaptor<Object> after = ArgumentCaptor.forClass(Object.class);
        verify(history).recordCreate(eq(ChangeDoc.PURCHASE_REQUEST), eq(TENANT), eq(USER), eq(300L), eq(REQUEST_NO),
                after.capture());
        org.assertj.core.api.Assertions.assertThat(after.getValue()).isSameAs(created);
    }

    @Test
    void updateRecordsBeforeAndAfterSnapshots() throws Exception {
        service.updateRequest(TENANT, USER, 300L, validPayload());

        ArgumentCaptor<Object> before = ArgumentCaptor.forClass(Object.class);
        ArgumentCaptor<Object> after = ArgumentCaptor.forClass(Object.class);
        verify(history).recordUpdate(eq(ChangeDoc.PURCHASE_REQUEST), eq(TENANT), eq(USER), eq(300L), eq(REQUEST_NO),
                before.capture(), after.capture());
        org.assertj.core.api.Assertions.assertThat(before.getValue()).isInstanceOf(PurchaseRequestVO.class);
        org.assertj.core.api.Assertions.assertThat(after.getValue()).isInstanceOf(PurchaseRequestVO.class);
    }

    @Test
    void deleteRecordsDeleteWithTheSnapshotReadBeforeTheSoftDelete() throws Exception {
        service.deleteRequest(TENANT, USER, 300L);

        verify(history).recordDelete(eq(ChangeDoc.PURCHASE_REQUEST), eq(TENANT), eq(USER), eq(300L), eq(REQUEST_NO),
                any(PurchaseRequestVO.class));
    }

    @Test
    void failedSaveRecordsNothing() throws Exception {
        PurchaseRequestSaveRequestVO invalid = validPayload();
        invalid.getDetails().get(0).setRequestQty(BigDecimal.ZERO);
        assertThatThrownBy(() -> service.createRequest(TENANT, USER, invalid))
                .isInstanceOf(ResponseStatusException.class);

        when(dao.softDeleteRequestHeader(anyMap())).thenReturn(0);
        assertThatThrownBy(() -> service.deleteRequest(TENANT, USER, 300L))
                .isInstanceOf(ResponseStatusException.class);

        when(dao.updateRequestHeader(anyMap())).thenReturn(0);
        assertThatThrownBy(() -> service.updateRequest(TENANT, USER, 300L, validPayload()))
                .isInstanceOf(ResponseStatusException.class);

        verifyNoInteractions(history);
    }

    private PurchaseRequestSaveRequestVO validPayload() {
        PurchaseRequestSaveRequestVO payload = new PurchaseRequestSaveRequestVO();
        payload.setRequestDt(LocalDate.of(2026, 11, 12));
        payload.setRemark("메모");
        PurchaseRequestDetailSaveRequestVO detail = new PurchaseRequestDetailSaveRequestVO();
        detail.setMaterialId(101L);
        detail.setRequestQty(new BigDecimal("10"));
        detail.setRequestDeliveryDt(LocalDate.of(2026, 11, 20));
        detail.setUseType("PRODUCTION");
        List<PurchaseRequestDetailSaveRequestVO> details = new ArrayList<PurchaseRequestDetailSaveRequestVO>(
                Arrays.asList(detail));
        payload.setDetails(details);
        return payload;
    }

    private PurchaseRequestVO storedRequest() {
        PurchaseRequestVO request = new PurchaseRequestVO();
        request.setPurchaseRequestId(300L);
        request.setTenantId(TENANT);
        request.setRequestNo(REQUEST_NO);
        request.setStatus("REQUESTED");
        return request;
    }
}
