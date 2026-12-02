package egovframework.let.quality.inspect.create.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.same;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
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
import egovframework.let.materials.common.DecimalPolicyTestSupport;
import egovframework.let.materials.request.create.domain.model.PurchaseRequestRequesterVO;
import egovframework.let.materials.request.create.domain.repository.PurchaseRequestDAO;
import egovframework.let.quality.inspect.create.domain.model.QualityInspectionArrivalRowVO;
import egovframework.let.quality.inspect.create.domain.model.QualityInspectionDetailSaveRequestVO;
import egovframework.let.quality.inspect.create.domain.model.QualityInspectionDetailVO;
import egovframework.let.quality.inspect.create.domain.model.QualityInspectionSaveRequestVO;
import egovframework.let.quality.inspect.create.domain.model.QualityInspectionVO;
import egovframework.let.quality.inspect.create.domain.repository.QualityInspectionDAO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

/** 수입검사 등록·수정·취소가 업무 변경 이력 공통 서비스를 올바른 인자로 호출하는지 확인한다. */
class QualityInspectionServiceHistoryTest {

    private static final Long TENANT = 1L;
    private static final String USER = "user01";
    private static final Long INSPECTION_ID = 900L;
    private static final String INSPECTION_NO = "QI-20261117-0001";
    private static final LocalDate INSPECTION_DT = LocalDate.of(2026, 11, 17);

    private final QualityInspectionDAO inspectionDAO = mock(QualityInspectionDAO.class);
    private final PurchaseRequestDAO requestDAO = mock(PurchaseRequestDAO.class);
    private final IdSequenceService idSequenceService = mock(IdSequenceService.class);
    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private QualityInspectionServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        service = new QualityInspectionServiceImpl(inspectionDAO, requestDAO, idSequenceService,
                DecimalPolicyTestSupport.policyService(), history);
        lenient().when(requestDAO.selectRequester(anyMap())).thenReturn(requester());
        lenient().when(inspectionDAO.selectInspector(anyMap())).thenReturn(requester());
        lenient().when(idSequenceService.nextValue(anyString(), anyString(), anyString())).thenReturn(1L);
        lenient().when(inspectionDAO.insertInspectionHeader(anyMap())).thenReturn(INSPECTION_ID);
        lenient().when(inspectionDAO.insertInspectionDetail(anyMap())).thenReturn(901L);
        lenient().when(inspectionDAO.selectArrivalRows(anyMap())).thenReturn(Arrays.asList(
                arrivalRow(21L, "10", "0"), arrivalRow(22L, "4", "1")));
        lenient().when(inspectionDAO.selectInspectionForUpdate(anyMap())).thenReturn(inspection("Y"));
        lenient().when(inspectionDAO.selectInspectionDetails(anyMap())).thenReturn(Arrays.asList(
                existing(71L, 1, 21L, "6", "1"), existing(72L, 2, 22L, "2", "0")));
        lenient().when(inspectionDAO.updateInspectionHeader(anyMap())).thenReturn(1);
        lenient().when(inspectionDAO.updateInspectionDetail(anyMap())).thenReturn(1);
        lenient().when(inspectionDAO.deleteInspectionDetail(anyMap())).thenReturn(1);
        lenient().when(inspectionDAO.cancelInspectionHeader(anyMap())).thenReturn(1);
    }

    @Test
    void createRecordsTheSavedInspection() throws Exception {
        QualityInspectionVO saved = inspection("Y");
        when(inspectionDAO.selectInspection(anyMap())).thenReturn(saved);

        QualityInspectionVO result = service.createInspection(TENANT, USER, request(save(21L, "7", "3")));

        assertThat(result).isSameAs(saved);
        verify(history).recordCreate(eq(ChangeDoc.QUALITY_INSPECTION), eq(TENANT), eq(USER), eq(INSPECTION_ID),
                eq(INSPECTION_NO), same(saved));
    }

    @Test
    void createDoesNotRecordWhenValidationOrSavingFails() throws Exception {
        assertThatThrownBy(() -> service.createInspection(TENANT, USER, request()))
                .isInstanceOf(RuntimeException.class);
        when(inspectionDAO.insertInspectionHeader(anyMap())).thenReturn(null);
        assertThatThrownBy(() -> service.createInspection(TENANT, USER, request(save(21L, "1", "0"))))
                .isInstanceOf(IllegalStateException.class);
        verifyNoInteractions(history);
    }

    @Test
    void updateRecordsTheStateBeforeAndAfterTheChange() throws Exception {
        QualityInspectionVO before = inspection("Y");
        QualityInspectionVO after = inspection("Y");
        when(inspectionDAO.selectInspection(anyMap())).thenReturn(before, after);

        QualityInspectionVO result = service.updateInspection(TENANT, USER, INSPECTION_ID,
                request(update(71L, "9", "1"), update(72L, "1", "1")));

        assertThat(result).isSameAs(after);
        verify(history).recordUpdate(eq(ChangeDoc.QUALITY_INSPECTION), eq(TENANT), eq(USER), eq(INSPECTION_ID),
                eq(INSPECTION_NO), same(before), same(after));
    }

    @Test
    void updateDoesNotRecordWhenTheHeaderUpdateLosesARace() throws Exception {
        when(inspectionDAO.updateInspectionHeader(anyMap())).thenReturn(0);
        assertThatThrownBy(() -> service.updateInspection(TENANT, USER, INSPECTION_ID,
                request(update(71L, "9", "1"), update(72L, "1", "1")))).isInstanceOf(RuntimeException.class);
        verify(history, never()).recordUpdate(any(), anyLong(), anyString(), anyLong(), any(), any(), any());
        verifyNoInteractions(history);
    }

    @Test
    void cancelRecordsTheCancellationAsAnUpdate() throws Exception {
        QualityInspectionVO before = inspection("Y");
        QualityInspectionVO after = inspection("N");
        when(inspectionDAO.selectInspection(anyMap())).thenReturn(before, after);

        QualityInspectionVO result = service.cancelInspection(TENANT, USER, INSPECTION_ID);

        assertThat(result).isSameAs(after);
        verify(history).recordUpdate(eq(ChangeDoc.QUALITY_INSPECTION), eq(TENANT), eq(USER), eq(INSPECTION_ID),
                eq(INSPECTION_NO), same(before), same(after));
    }

    @Test
    void cancelDoesNotRecordWhenAlreadyCanceledOrTheHeaderUpdateLosesARace() throws Exception {
        when(inspectionDAO.selectInspectionForUpdate(anyMap())).thenReturn(inspection("N"));
        assertThatThrownBy(() -> service.cancelInspection(TENANT, USER, INSPECTION_ID))
                .isInstanceOf(RuntimeException.class);
        when(inspectionDAO.selectInspectionForUpdate(anyMap())).thenReturn(inspection("Y"));
        when(inspectionDAO.selectInspection(anyMap())).thenReturn(inspection("Y"));
        when(inspectionDAO.cancelInspectionHeader(anyMap())).thenReturn(0);
        assertThatThrownBy(() -> service.cancelInspection(TENANT, USER, INSPECTION_ID))
                .isInstanceOf(RuntimeException.class);
        verifyNoInteractions(history);
    }

    private static PurchaseRequestRequesterVO requester() {
        PurchaseRequestRequesterVO requester = new PurchaseRequestRequesterVO();
        requester.setUserId(5L);
        requester.setDepartmentId(7L);
        return requester;
    }

    private static QualityInspectionVO inspection(String useAt) {
        QualityInspectionVO inspection = new QualityInspectionVO();
        inspection.setQualityInspectionId(INSPECTION_ID);
        inspection.setInspectionNo(INSPECTION_NO);
        inspection.setInspectionDt(INSPECTION_DT);
        inspection.setInspectorId(5L);
        inspection.setUseAt(useAt);
        return inspection;
    }

    private static QualityInspectionArrivalRowVO arrivalRow(Long id, String arrivalQty, String inspectedQty) {
        QualityInspectionArrivalRowVO row = new QualityInspectionArrivalRowVO();
        row.setPurchaseArrivalDetailId(id);
        row.setPurchaseArrivalId(800L);
        row.setArrivalNo("MP-20261117-0001");
        row.setArrivalUseAt("Y");
        row.setInspectAt("Y");
        row.setPurchaseOrderDetailId(id - 10L);
        row.setMaterialId(100L);
        row.setArrivalQty(new BigDecimal(arrivalQty));
        row.setInspectedQty(new BigDecimal(inspectedQty));
        return row;
    }

    private static QualityInspectionDetailVO existing(Long id, int lineNo, Long arrivalDetailId, String pass,
            String fail) {
        QualityInspectionDetailVO detail = new QualityInspectionDetailVO();
        detail.setQualityInspectionDetailId(id);
        detail.setLineNo(lineNo);
        detail.setPurchaseArrivalDetailId(arrivalDetailId);
        detail.setPassQty(new BigDecimal(pass));
        detail.setFailQty(new BigDecimal(fail));
        return detail;
    }

    private static QualityInspectionDetailSaveRequestVO save(Long arrivalDetailId, String pass, String fail) {
        QualityInspectionDetailSaveRequestVO detail = new QualityInspectionDetailSaveRequestVO();
        detail.setPurchaseArrivalDetailId(arrivalDetailId);
        detail.setPassQty(new BigDecimal(pass));
        detail.setFailQty(new BigDecimal(fail));
        return detail;
    }

    private static QualityInspectionDetailSaveRequestVO update(Long detailId, String pass, String fail) {
        QualityInspectionDetailSaveRequestVO detail = new QualityInspectionDetailSaveRequestVO();
        detail.setQualityInspectionDetailId(detailId);
        detail.setPassQty(new BigDecimal(pass));
        detail.setFailQty(new BigDecimal(fail));
        return detail;
    }

    private static QualityInspectionSaveRequestVO request(QualityInspectionDetailSaveRequestVO... details) {
        QualityInspectionSaveRequestVO request = new QualityInspectionSaveRequestVO();
        request.setInspectionDt(INSPECTION_DT);
        request.setDetails(new ArrayList<QualityInspectionDetailSaveRequestVO>(Arrays.asList(details)));
        return request;
    }
}
