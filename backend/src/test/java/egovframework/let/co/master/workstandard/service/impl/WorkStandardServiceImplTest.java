package egovframework.let.co.master.workstandard.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;

import egovframework.let.co.master.material.domain.model.MaterialInfoVO;
import egovframework.let.co.master.material.domain.repository.MaterialInfoDAO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardAggregateVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardFormulaVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardHeaderVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardKey;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardProcessInputBatchVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardProcessInputVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardProcessVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardReferenceCondition;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardRequestVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardSearchCondition;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardSetProductVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardSubMaterialVO;
import egovframework.let.co.master.workstandard.domain.repository.WorkStandardDAO;
import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

class WorkStandardServiceImplTest {
    private static final Long TENANT_ID = 7L;
    private static final Long ACTOR_ID = 9L;
    private static final Long DOCUMENT_ID = 21L;
    private static final LocalDateTime UPDATED_AT = LocalDateTime.of(2026, 12, 2, 10, 15);

    private final WorkStandardDAO dao = mock(WorkStandardDAO.class);
    private final MaterialInfoDAO materialDAO = mock(MaterialInfoDAO.class);
    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private final IdSequenceService idSequenceService = mock(IdSequenceService.class);
    private WorkStandardServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        service = new WorkStandardServiceImpl(dao, materialDAO, history, idSequenceService);
        when(idSequenceService.nextValue(anyString(), anyString(), anyString())).thenReturn(1L);
        when(dao.selectActiveMaterial(any(WorkStandardReferenceCondition.class))).thenReturn(Boolean.TRUE);
        when(dao.selectActiveUser(any(WorkStandardReferenceCondition.class))).thenReturn(Boolean.TRUE);
        when(dao.selectActiveProcessMap(any(WorkStandardReferenceCondition.class))).thenReturn(Boolean.TRUE);
        when(dao.selectActiveCommonCode(any(WorkStandardReferenceCondition.class))).thenReturn(Boolean.TRUE);
        when(materialDAO.selectMaterialById(anyMap())).thenAnswer(invocation -> {
            MaterialInfoVO material = new MaterialInfoVO();
            material.setParentAt("N");
            material.setUnit("kg");
            material.setMaterialDivisionCode("SET");
            return material;
        });
        when(dao.selectWorkStandardHeaderByMaterialId(any(WorkStandardReferenceCondition.class)))
                .thenReturn(null);
        when(dao.deleteProcessRows(any(WorkStandardKey.class))).thenReturn(1);
        when(dao.deleteFormulaRows(any(WorkStandardKey.class))).thenReturn(1);
        when(dao.deleteSubMaterialRows(any(WorkStandardKey.class))).thenReturn(1);
        when(dao.deleteSetProductRows(any(WorkStandardKey.class))).thenReturn(1);
        when(dao.insertProcessRows(any())).thenReturn(1);
        when(dao.insertFormulaRows(any())).thenReturn(1);
        when(dao.insertSubMaterialRows(any())).thenReturn(1);
        when(dao.insertSetProductRows(any())).thenReturn(1);
        when(dao.updatePreviousRevisionEndDate(any(WorkStandardHeaderVO.class))).thenReturn(1);
    }

    @Test
    void createPersistsHeaderAndEveryDetailCollectionOnceAndRecordsAggregate() throws Exception {
        when(dao.insertWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(DOCUMENT_ID);
        String managementNo = workStandardNo(1L);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class)))
                .thenReturn(header(managementNo, UPDATED_AT));
        WorkStandardAggregateVO persisted = aggregate(header(managementNo, UPDATED_AT),
                Collections.singletonList(processRow(1)),
                Collections.singletonList(formulaRow(1)),
                Collections.singletonList(subMaterialRow(1)),
                Collections.singletonList(setProductRow(1)));
        stubAggregateRows(persisted);

        WorkStandardAggregateVO result = service.createWorkStandard(TENANT_ID, ACTOR_ID, request());

        assertThat(result.getHeader().getWorkStandardId()).isEqualTo(DOCUMENT_ID);
        verify(dao).insertWorkStandardHeader(org.mockito.ArgumentMatchers.argThat(value ->
                TENANT_ID.equals(value.getTenantId())
                        && ACTOR_ID.equals(value.getActorId())
                        && Long.valueOf(3L).equals(value.getMaterialId())
                        && "single".equals(value.getItemKind())
                        && managementNo.equals(value.getWorkStandardNo())
                        && "MGMT-21".equals(value.getManagementNo())));
        verify(dao).insertProcessRows(org.mockito.ArgumentMatchers.argThat(
                batch -> batch.getRows().size() == 1 && batch.getRows().get(0).getSortSeq() == 1));
        verify(dao).insertFormulaRows(org.mockito.ArgumentMatchers.argThat(
                batch -> batch.getRows().size() == 1 && "kg".equals(batch.getRows().get(0).getUnit())));
        verify(dao).insertSubMaterialRows(org.mockito.ArgumentMatchers.argThat(
                batch -> batch.getRows().size() == 1 && batch.getRows().get(0).getSortSeq() == 1));
        verify(dao).insertSetProductRows(org.mockito.ArgumentMatchers.argThat(
                batch -> batch.getRows().size() == 1 && batch.getRows().get(0).getSortSeq() == 1));
        verify(history).recordCreate(
                ChangeDoc.WORK_STANDARD, TENANT_ID, "9", DOCUMENT_ID, managementNo, result);
        verify(idSequenceService).nextValue("WORK_STANDARD_NO", TENANT_ID.toString(),
                LocalDate.now().format(java.time.format.DateTimeFormatter.BASIC_ISO_DATE));
    }

    @Test
    void createWorkStandard_passesContentWeightThroughToInsertedFormulaRow() throws Exception {
        when(dao.insertWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(DOCUMENT_ID);
        String managementNo = workStandardNo(1L);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class)))
                .thenReturn(header(managementNo, UPDATED_AT));
        WorkStandardAggregateVO persisted = aggregate(header(managementNo, UPDATED_AT),
                Collections.singletonList(processRow(1)),
                Collections.singletonList(formulaRow(1)),
                Collections.singletonList(subMaterialRow(1)),
                Collections.singletonList(setProductRow(1)));
        stubAggregateRows(persisted);
        WorkStandardRequestVO payload = request();
        payload.getFormulaRows().get(0).setContentWeight(new BigDecimal("12.5"));

        service.createWorkStandard(TENANT_ID, ACTOR_ID, payload);

        verify(dao).insertFormulaRows(org.mockito.ArgumentMatchers.argThat(
                batch -> new BigDecimal("12.5").compareTo(batch.getRows().get(0).getContentWeight()) == 0));
    }

    @Test
    void createWorkStandard_allowsNullContentWeight() throws Exception {
        when(dao.insertWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(DOCUMENT_ID);
        String managementNo = workStandardNo(1L);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class)))
                .thenReturn(header(managementNo, UPDATED_AT));
        WorkStandardAggregateVO persisted = aggregate(header(managementNo, UPDATED_AT),
                Collections.singletonList(processRow(1)),
                Collections.singletonList(formulaRow(1)),
                Collections.singletonList(subMaterialRow(1)),
                Collections.singletonList(setProductRow(1)));
        stubAggregateRows(persisted);

        service.createWorkStandard(TENANT_ID, ACTOR_ID, request());

        verify(dao).insertFormulaRows(org.mockito.ArgumentMatchers.argThat(
                batch -> batch.getRows().get(0).getContentWeight() == null));
    }

    @Test
    void createWorkStandard_rejectsNonPositiveContentWeight() throws Exception {
        WorkStandardRequestVO zero = request();
        zero.getFormulaRows().get(0).setContentWeight(BigDecimal.ZERO);
        WorkStandardRequestVO negative = request();
        negative.getFormulaRows().get(0).setContentWeight(new BigDecimal("-1"));

        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, zero))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, negative))
                .isInstanceOf(IllegalArgumentException.class);
        verify(dao, never()).insertFormulaRows(any());
    }

    @Test
    void latestSubMaterialReturnsOnlyTheLatestRevisionRowsInOrder() throws Exception {
        WorkStandardHeaderVO latestHeader = header("WS-2", UPDATED_AT);
        latestHeader.setWorkStandardId(1002L);
        latestHeader.setMaterialId(2L);
        when(dao.selectWorkStandardHeaderByMaterialId(any(WorkStandardReferenceCondition.class)))
                .thenReturn(latestHeader);
        WorkStandardSubMaterialVO first = subMaterialRow(1);
        first.setMaterialId(7L);
        WorkStandardSubMaterialVO second = subMaterialRow(2);
        second.setMaterialId(8L);
        when(dao.selectSubMaterialRows(any(WorkStandardKey.class))).thenReturn(Arrays.asList(first, second));

        List<WorkStandardSubMaterialVO> rows = service.getLatestSubMaterial(TENANT_ID, 2L);

        assertThat(rows).extracting("materialId").containsExactly(7L, 8L);
        verify(dao).selectSubMaterialRows(org.mockito.ArgumentMatchers.argThat(
                key -> TENANT_ID.equals(key.getTenantId()) && Long.valueOf(1002L).equals(key.getWorkStandardId())));
    }

    @Test
    void latestSubMaterialIsEmptyWhenTheMaterialHasNoWorkStandard() throws Exception {
        when(dao.selectWorkStandardHeaderByMaterialId(any(WorkStandardReferenceCondition.class))).thenReturn(null);

        assertThat(service.getLatestSubMaterial(TENANT_ID, 2L)).isEmpty();

        verify(dao, never()).selectSubMaterialRows(any(WorkStandardKey.class));
    }

    @Test
    void latestSubMaterialRejectsMissingMaterialId() {
        assertThatThrownBy(() -> service.getLatestSubMaterial(TENANT_ID, null))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.getLatestSubMaterial(TENANT_ID, 0L))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void createWorkStandard_issuesWorkStandardNoAndStoresUserManagementNo() throws Exception {
        when(dao.insertWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(DOCUMENT_ID);
        WorkStandardHeaderVO savedHeader = header(workStandardNo(1L), UPDATED_AT);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class))).thenReturn(savedHeader);
        stubAggregateRows(aggregate(savedHeader, Collections.emptyList(), Collections.emptyList(),
                Collections.emptyList(), Collections.emptyList()));
        WorkStandardRequestVO payload = request();
        payload.setManagementNo("  USER-MGMT-1  ");

        service.createWorkStandard(TENANT_ID, ACTOR_ID, payload);

        verify(dao).insertWorkStandardHeader(org.mockito.ArgumentMatchers.argThat(value ->
                value.getWorkStandardNo() != null
                        && value.getWorkStandardNo().matches("WS-\\d{8}-0001")
                        && "USER-MGMT-1".equals(value.getManagementNo())
                        && value.getRevision() == (short) 1
                        && "".equals(value.getChangeReason())));
        verify(idSequenceService).nextValue("WORK_STANDARD_NO", TENANT_ID.toString(),
                LocalDate.now().format(java.time.format.DateTimeFormatter.BASIC_ISO_DATE));
    }

    @Test
    void createWorkStandard_rejectsSetProductRowsWhenMaterialDivisionIsNotSet() throws Exception {
        when(materialDAO.selectMaterialById(anyMap())).thenAnswer(invocation -> {
            MaterialInfoVO material = new MaterialInfoVO();
            material.setParentAt("N");
            material.setUnit("kg");
            material.setMaterialDivisionCode("ETC");
            return material;
        });

        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, request()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("셋트제품은 품목구분이 셋트인 품목에서만 입력할 수 있습니다.");

        verify(dao, never()).insertWorkStandardHeader(any());
        verifyNoInteractions(history);
    }

    @Test
    void createWorkStandard_rejectsMissingEstablishedDate() throws Exception {
        WorkStandardRequestVO payload = request();
        payload.setEstablishedDt(null);

        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, payload))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("제정일자는 필수입니다.");

        verify(dao, never()).insertWorkStandardHeader(any());
        verifyNoInteractions(history);
    }

    @Test
    void createWorkStandard_rejectsBlankManagementNo() throws Exception {
        for (String blank : new String[] {null, "", "   "}) {
            WorkStandardRequestVO payload = request();
            payload.setManagementNo(blank);
            assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, payload))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessage("관리번호는 필수입니다.");
        }
        WorkStandardRequestVO tooLong = request();
        tooLong.setManagementNo(new String(new char[101]).replace('\0', 'A'));
        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, tooLong))
                .isInstanceOf(IllegalArgumentException.class);

        verify(dao, never()).insertWorkStandardHeader(any());
        verifyNoInteractions(history);
    }

    @Test
    void createWorkStandard_duplicateManagementNo_throwsConflict() throws Exception {
        when(dao.insertWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenThrow(
                new DuplicateKeyException("duplicate key value violates unique constraint "
                        + "\"uq_co_work_standard_hd_tenant_management_no\""));

        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, request()))
                .isInstanceOfSatisfying(ResponseStatusException.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(ex.getReason()).isEqualTo("이미 사용 중인 관리번호입니다.");
                });

        verifyNoInteractions(history);
    }

    @Test
    void updateWorkStandard_duplicateManagementNo_throwsConflict() throws Exception {
        when(dao.selectWorkStandardHeaderForUpdate(any(WorkStandardKey.class)))
                .thenReturn(header("WS-21", UPDATED_AT));
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class)))
                .thenReturn(header("WS-21", UPDATED_AT));
        stubAggregateRows(aggregate(header("WS-21", UPDATED_AT), Collections.emptyList(),
                Collections.emptyList(), Collections.emptyList(), Collections.emptyList()));
        when(dao.updateWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenThrow(
                new DuplicateKeyException("duplicate key value violates unique constraint "
                        + "\"uq_co_work_standard_hd_tenant_management_no\""));
        WorkStandardRequestVO payload = request();
        payload.setExpectedUpdatedAt(UPDATED_AT);

        assertThatThrownBy(() -> service.updateWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload))
                .isInstanceOfSatisfying(ResponseStatusException.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(ex.getReason()).isEqualTo("이미 사용 중인 관리번호입니다.");
                });

        verifyNoInteractions(history);
    }

    @Test
    void updateWorkStandard_keepsWorkStandardNo_andUpdatesManagementNo() throws Exception {
        WorkStandardHeaderVO beforeHeader = header("WS-21", UPDATED_AT);
        WorkStandardHeaderVO afterHeader = header("WS-21", UPDATED_AT.plusMinutes(1));
        when(dao.selectWorkStandardHeaderForUpdate(any(WorkStandardKey.class))).thenReturn(beforeHeader);
        when(dao.updateWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(1);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class)))
                .thenReturn(beforeHeader, afterHeader);
        WorkStandardAggregateVO empty = aggregate(beforeHeader, Collections.emptyList(),
                Collections.emptyList(), Collections.emptyList(), Collections.emptyList());
        stubAggregateRows(empty);
        WorkStandardRequestVO payload = request();
        payload.setManagementNo(" NEW-MGMT ");
        payload.setExpectedUpdatedAt(UPDATED_AT);

        service.updateWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload);

        verify(dao).updateWorkStandardHeader(org.mockito.ArgumentMatchers.argThat(value ->
                "WS-21".equals(value.getWorkStandardNo())
                        && "NEW-MGMT".equals(value.getManagementNo())));
        verify(idSequenceService, never()).nextValue(anyString(), anyString(), anyString());
    }

    @Test
    void updateRejectsBlankManagementNoBeforeMutation() throws Exception {
        WorkStandardRequestVO payload = request();
        payload.setManagementNo(" ");
        payload.setExpectedUpdatedAt(UPDATED_AT);

        assertThatThrownBy(() -> service.updateWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload))
                .isInstanceOf(IllegalArgumentException.class);

        verify(dao, never()).updateWorkStandardHeader(any());
        verifyNoInteractions(history);
    }

    @Test
    void createAllowsDifferentFormulaRowsToShareAnInputOrder() throws Exception {
        when(dao.insertWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(DOCUMENT_ID);
        String managementNo = workStandardNo(1L);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class)))
                .thenReturn(header(managementNo, UPDATED_AT));

        WorkStandardRequestVO payload = request();
        WorkStandardRequestVO.FormulaRow sameOrder = new WorkStandardRequestVO.FormulaRow();
        sameOrder.setMaterialId(5L);
        sameOrder.setInputOrder("가");
        sameOrder.setContentPercent(BigDecimal.ZERO);
        payload.setFormulaRows(Arrays.asList(payload.getFormulaRows().get(0), sameOrder));

        service.createWorkStandard(TENANT_ID, ACTOR_ID, payload);

        verify(dao).insertFormulaRows(org.mockito.ArgumentMatchers.argThat(batch ->
                batch.getRows().size() == 2
                        && "가".equals(batch.getRows().get(0).getInputOrder())
                        && "가".equals(batch.getRows().get(1).getInputOrder())));
    }

    @Test
    void updateLocksAndReplacesAllDetailCollectionsAndRecordsBeforeAndAfter() throws Exception {
        WorkStandardHeaderVO beforeHeader = header("WS-21", UPDATED_AT);
        WorkStandardHeaderVO afterHeader = header("WS-21", UPDATED_AT.plusMinutes(1));
        when(dao.selectWorkStandardHeaderForUpdate(any(WorkStandardKey.class))).thenReturn(beforeHeader);
        when(dao.updateWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(1);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class)))
                .thenReturn(beforeHeader, afterHeader);
        WorkStandardAggregateVO before = aggregate(beforeHeader,
                Collections.singletonList(processRow(1)), Collections.singletonList(formulaRow(1)),
                Collections.singletonList(subMaterialRow(1)), Collections.singletonList(setProductRow(1)));
        WorkStandardAggregateVO after = aggregate(afterHeader,
                Collections.singletonList(processRow(2)), Collections.singletonList(formulaRow(2)),
                Collections.singletonList(subMaterialRow(2)), Collections.singletonList(setProductRow(2)));
        stubAggregateRows(before, after);
        WorkStandardRequestVO payload = request();
        payload.setExpectedUpdatedAt(UPDATED_AT);

        WorkStandardAggregateVO result = service.updateWorkStandard(
                TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload);

        assertThat(result.getProcessRows()).extracting(WorkStandardProcessVO::getSortSeq).containsExactly(2);
        verify(dao).selectWorkStandardHeaderForUpdate(org.mockito.ArgumentMatchers.argThat(
                key -> TENANT_ID.equals(key.getTenantId()) && DOCUMENT_ID.equals(key.getWorkStandardId())));
        verify(dao).updateWorkStandardHeader(org.mockito.ArgumentMatchers.argThat(value ->
                DOCUMENT_ID.equals(value.getWorkStandardId())
                        && UPDATED_AT.equals(value.getExpectedUpdatedAt())
                        && "WS-21".equals(value.getWorkStandardNo())
                        && "MGMT-21".equals(value.getManagementNo())));
        verify(dao).shiftProcessSortSequences(any());
        verify(dao).shiftFormulaSortSequences(any());
        verify(dao).shiftSubMaterialSortSequences(any());
        verify(dao).shiftSetProductSortSequences(any());
        verify(dao).deleteProcessRowsExceptIds(org.mockito.ArgumentMatchers.argThat(
                batch -> batch.getRows().isEmpty()));
        verify(dao).deleteFormulaRowsExceptIds(org.mockito.ArgumentMatchers.argThat(
                batch -> batch.getRows().isEmpty()));
        verify(dao).deleteSubMaterialRowsExceptIds(org.mockito.ArgumentMatchers.argThat(
                batch -> batch.getRows().isEmpty()));
        verify(dao).deleteSetProductRowsExceptIds(org.mockito.ArgumentMatchers.argThat(
                batch -> batch.getRows().isEmpty()));
        verify(dao).insertProcessRows(any());
        verify(dao).insertFormulaRows(any());
        verify(dao).insertSubMaterialRows(any());
        verify(dao).insertSetProductRows(any());
        verify(history).recordUpdate(eq(ChangeDoc.WORK_STANDARD), eq(TENANT_ID), eq("9"), eq(DOCUMENT_ID),
                eq("WS-21"), org.mockito.ArgumentMatchers.argThat(snapshot ->
                        snapshot instanceof WorkStandardAggregateVO
                                && ((WorkStandardAggregateVO) snapshot).getFormulaRows().size() == 1
                                && ((WorkStandardAggregateVO) snapshot).getProcessRows().size() == 1
                                && ((WorkStandardAggregateVO) snapshot).getSubMaterialRows().size() == 1
                                && ((WorkStandardAggregateVO) snapshot).getSetProductRows().size() == 1), eq(result));
    }

    @Test
    void updatePreservesDetailIdsAndRegistrationAuditValues() throws Exception {
        LocalDateTime createdAt = UPDATED_AT.minusDays(3);
        WorkStandardProcessVO oldProcess = processRow(1);
        oldProcess.setProcessDetailId(101L);
        oldProcess.setCreatedAt(createdAt);
        oldProcess.setCreatedBy(11L);
        WorkStandardFormulaVO oldFormula = formulaRow(1);
        oldFormula.setFormulaDetailId(202L);
        oldFormula.setCreatedAt(createdAt);
        oldFormula.setCreatedBy(12L);
        WorkStandardSubMaterialVO oldSubMaterial = subMaterialRow(1);
        oldSubMaterial.setSubMaterialDetailId(303L);
        oldSubMaterial.setCreatedAt(createdAt);
        oldSubMaterial.setCreatedBy(13L);
        WorkStandardSetProductVO oldSetProduct = setProductRow(1);
        oldSetProduct.setSetProductDetailId(404L);
        oldSetProduct.setCreatedAt(createdAt);
        oldSetProduct.setCreatedBy(14L);
        WorkStandardHeaderVO beforeHeader = header("WS-21", UPDATED_AT);
        WorkStandardHeaderVO afterHeader = header("WS-21", UPDATED_AT.plusMinutes(1));
        when(dao.selectWorkStandardHeaderForUpdate(any(WorkStandardKey.class))).thenReturn(beforeHeader);
        when(dao.updateWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(1);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class)))
                .thenReturn(beforeHeader, afterHeader);
        WorkStandardAggregateVO before = aggregate(beforeHeader,
                Collections.singletonList(oldProcess), Collections.singletonList(oldFormula),
                Collections.singletonList(oldSubMaterial), Collections.singletonList(oldSetProduct));
        stubAggregateRows(before, before);

        ObjectMapper mapper = new ObjectMapper().findAndRegisterModules()
                .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
        ObjectNode body = mapper.valueToTree(request());
        ((ObjectNode) body.withArray("processRows").get(0)).put("processDetailId", 101L);
        ((ObjectNode) body.withArray("formulaRows").get(0)).put("formulaDetailId", 202L);
        ((ObjectNode) body.withArray("subMaterialRows").get(0)).put("subMaterialDetailId", 303L);
        ((ObjectNode) body.withArray("setProductRows").get(0)).put("setProductDetailId", 404L);
        WorkStandardRequestVO payload = mapper.treeToValue(body, WorkStandardRequestVO.class);
        payload.setExpectedUpdatedAt(UPDATED_AT);

        service.updateWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload);

        verify(dao).insertProcessRows(org.mockito.ArgumentMatchers.argThat(batch -> {
            WorkStandardProcessVO row = batch.getRows().get(0);
            return Long.valueOf(101L).equals(row.getProcessDetailId())
                    && createdAt.equals(row.getCreatedAt())
                    && Long.valueOf(11L).equals(row.getCreatedBy());
        }));
        verify(dao).insertFormulaRows(org.mockito.ArgumentMatchers.argThat(batch -> {
            WorkStandardFormulaVO row = batch.getRows().get(0);
            return Long.valueOf(202L).equals(row.getFormulaDetailId())
                    && createdAt.equals(row.getCreatedAt())
                    && Long.valueOf(12L).equals(row.getCreatedBy());
        }));
        verify(dao).insertSubMaterialRows(org.mockito.ArgumentMatchers.argThat(batch -> {
            WorkStandardSubMaterialVO row = batch.getRows().get(0);
            return Long.valueOf(303L).equals(row.getSubMaterialDetailId())
                    && createdAt.equals(row.getCreatedAt())
                    && Long.valueOf(13L).equals(row.getCreatedBy());
        }));
        verify(dao).insertSetProductRows(org.mockito.ArgumentMatchers.argThat(batch -> {
            WorkStandardSetProductVO row = batch.getRows().get(0);
            return Long.valueOf(404L).equals(row.getSetProductDetailId())
                    && createdAt.equals(row.getCreatedAt())
                    && Long.valueOf(14L).equals(row.getCreatedBy());
        }));
    }

    @Test
    void updateRejectsDetailIdsOutsideTheCurrentAggregate() throws Exception {
        WorkStandardHeaderVO existing = header("WS-21", UPDATED_AT);
        when(dao.selectWorkStandardHeaderForUpdate(any(WorkStandardKey.class))).thenReturn(existing);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class))).thenReturn(existing);
        WorkStandardProcessVO persisted = processRow(1);
        persisted.setProcessDetailId(101L);
        WorkStandardAggregateVO before = aggregate(existing, Collections.singletonList(persisted),
                Collections.singletonList(formulaRow(1)), Collections.singletonList(subMaterialRow(1)),
                Collections.singletonList(setProductRow(1)));
        stubAggregateRows(before);

        WorkStandardRequestVO payload = requestWithDetailIds(999L, null, null, null);
        payload.setExpectedUpdatedAt(UPDATED_AT);

        assertThatThrownBy(() -> service.updateWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload))
                .isInstanceOf(IllegalArgumentException.class);
        verify(dao, never()).updateWorkStandardHeader(any(WorkStandardHeaderVO.class));
        verify(dao, never()).insertProcessRows(any());
        verifyNoInteractions(history);
    }

    @Test
    void updateRejectsDuplicateDetailIds() throws Exception {
        WorkStandardHeaderVO existing = header("WS-21", UPDATED_AT);
        when(dao.selectWorkStandardHeaderForUpdate(any(WorkStandardKey.class))).thenReturn(existing);
        when(dao.updateWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(1);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class))).thenReturn(existing, existing);
        WorkStandardProcessVO persisted = processRow(1);
        persisted.setProcessDetailId(101L);
        WorkStandardAggregateVO before = aggregate(existing, Collections.singletonList(persisted),
                Collections.singletonList(formulaRow(1)), Collections.singletonList(subMaterialRow(1)),
                Collections.singletonList(setProductRow(1)));
        stubAggregateRows(before);
        WorkStandardRequestVO payload = requestWithDetailIds(101L, null, null, null);
        WorkStandardRequestVO.ProcessRow duplicate = payload.getProcessRows().get(0);
        payload.setProcessRows(Arrays.asList(duplicate, duplicate));
        payload.setExpectedUpdatedAt(UPDATED_AT);

        assertThatThrownBy(() -> service.updateWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload))
                .isInstanceOf(IllegalArgumentException.class);
        verify(dao, never()).updateWorkStandardHeader(any(WorkStandardHeaderVO.class));
        verifyNoInteractions(history);
    }

    @Test
    void createRejectsPersistedDetailIdsBeforeInsertingHeader() throws Exception {
        WorkStandardRequestVO payload = requestWithDetailIds(101L, null, null, null);

        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, payload))
                .isInstanceOf(IllegalArgumentException.class);

        verify(dao, never()).insertWorkStandardHeader(any(WorkStandardHeaderVO.class));
        verifyNoInteractions(history);
    }

    @Test
    void updateWithEmptyArraysDeletesProcessSubMaterialAndSetProductRowsButKeepsTheRequiredFormula() throws Exception {
        WorkStandardHeaderVO existing = header("WS-21", UPDATED_AT);
        when(dao.selectWorkStandardHeaderForUpdate(any(WorkStandardKey.class))).thenReturn(existing);
        when(dao.updateWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(1);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class)))
                .thenReturn(existing, header("WS-21", UPDATED_AT.plusMinutes(1)));
        WorkStandardAggregateVO before = aggregate(existing,
                Collections.singletonList(processRow(1)), Collections.singletonList(formulaRow(1)),
                Collections.singletonList(subMaterialRow(1)), Collections.singletonList(setProductRow(1)));
        WorkStandardAggregateVO after = aggregate(header("WS-21", UPDATED_AT.plusMinutes(1)),
                Collections.emptyList(), Collections.singletonList(formulaRow(1)), Collections.emptyList(),
                Collections.emptyList());
        stubAggregateRows(before, after);
        WorkStandardRequestVO payload = request();
        payload.setExpectedUpdatedAt(UPDATED_AT);
        payload.setProcessRows(Collections.emptyList());
        payload.setSubMaterialRows(Collections.emptyList());
        payload.setSetProductRows(Collections.emptyList());

        WorkStandardAggregateVO saved = service.updateWorkStandard(
                TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload);

        assertThat(saved.getProcessRows()).isEmpty();
        assertThat(saved.getFormulaRows()).hasSize(1);
        assertThat(saved.getSubMaterialRows()).isEmpty();
        assertThat(saved.getSetProductRows()).isEmpty();
        verify(dao).deleteProcessRowsExceptIds(org.mockito.ArgumentMatchers.argThat(
                batch -> batch.getRows().isEmpty()));
        verify(dao).deleteFormulaRowsExceptIds(org.mockito.ArgumentMatchers.argThat(
                batch -> batch.getRows().isEmpty()));
        verify(dao).insertFormulaRows(org.mockito.ArgumentMatchers.argThat(
                batch -> batch.getRows().size() == 1));
        verify(dao).deleteSubMaterialRowsExceptIds(org.mockito.ArgumentMatchers.argThat(
                batch -> batch.getRows().isEmpty()));
        verify(dao).deleteSetProductRowsExceptIds(org.mockito.ArgumentMatchers.argThat(
                batch -> batch.getRows().isEmpty()));
        verify(dao, never()).insertProcessRows(any());
        verify(dao, never()).insertSubMaterialRows(any());
        verify(dao, never()).insertSetProductRows(any());
    }

    @Test
    void rejectsFormulaTotalNotExactlyHundred() throws Exception {
        // 행마다 0~100 범위를 지키면서 합계만 100에서 벗어나는 조합: {첫 행, 둘째 행, 메시지에 나올 합계}
        for (String[] rows : new String[][] {{"60", "39.99", "99.99"}, {"60", "40.01", "100.01"}, {"0", "0", "0"}}) {
            WorkStandardRequestVO payload = request();
            WorkStandardRequestVO.FormulaRow second = new WorkStandardRequestVO.FormulaRow();
            second.setMaterialId(5L);
            second.setInputOrder("나");
            payload.getFormulaRows().get(0).setContentPercent(new BigDecimal(rows[0]));
            second.setContentPercent(new BigDecimal(rows[1]));
            payload.setFormulaRows(Arrays.asList(payload.getFormulaRows().get(0), second));

            assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, payload))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessage("배합비 함량 합계는 100%여야 합니다. (현재 " + rows[2] + "%)");
        }
        verify(dao, never()).insertWorkStandardHeader(any());
        verifyNoInteractions(history);
    }

    @Test
    void acceptsFormulaRowsSummingToExactlyHundred() throws Exception {
        when(dao.insertWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(DOCUMENT_ID);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class)))
                .thenReturn(header(workStandardNo(1L), UPDATED_AT));
        WorkStandardRequestVO payload = request();
        WorkStandardRequestVO.FormulaRow second = new WorkStandardRequestVO.FormulaRow();
        second.setMaterialId(5L);
        second.setInputOrder("나");
        second.setContentPercent(new BigDecimal("40.25"));
        payload.getFormulaRows().get(0).setContentPercent(new BigDecimal("59.75"));
        payload.setFormulaRows(Arrays.asList(payload.getFormulaRows().get(0), second));

        service.createWorkStandard(TENANT_ID, ACTOR_ID, payload);

        verify(dao).insertFormulaRows(org.mockito.ArgumentMatchers.argThat(
                batch -> batch.getRows().size() == 2));
    }

    @Test
    void rejectsEmptyFormulaForNonChildItem() throws Exception {
        WorkStandardRequestVO payload = request();
        payload.setFormulaRows(Collections.<WorkStandardRequestVO.FormulaRow>emptyList());

        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, payload))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageStartingWith("배합비 함량 합계는 100%여야 합니다.");

        verify(dao, never()).insertWorkStandardHeader(any());
    }

    @Test
    void rejectsBomTypeThatIsNotAnActiveCommonCode() throws Exception {
        when(dao.selectActiveCommonCode(any(WorkStandardReferenceCondition.class))).thenAnswer(invocation -> {
            WorkStandardReferenceCondition condition = invocation.getArgument(0);
            return !"주원료".equals(condition.getItemCode());
        });
        WorkStandardRequestVO payload = request();
        payload.getFormulaRows().get(0).setBomType("주원료");

        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, payload))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("배합비 BOM구분을 확인해 주세요.");

        verify(dao, never()).insertWorkStandardHeader(any());
    }

    @Test
    void blankBomTypeDefaultsToPurchase() throws Exception {
        when(dao.insertWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(DOCUMENT_ID);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class)))
                .thenReturn(header(workStandardNo(1L), UPDATED_AT));
        WorkStandardRequestVO payload = request();
        payload.getFormulaRows().get(0).setBomType("  ");

        service.createWorkStandard(TENANT_ID, ACTOR_ID, payload);

        verify(dao).insertFormulaRows(org.mockito.ArgumentMatchers.argThat(
                batch -> "PURCHASE".equals(batch.getRows().get(0).getBomType())));
    }

    @Test
    void rejectsSemiRowThatLeadsBackToTheItemItself() throws Exception {
        Map<Long, List<WorkStandardFormulaVO>> latest = new HashMap<Long, List<WorkStandardFormulaVO>>();
        latest.put(2L, Collections.singletonList(semiFormula(3L, "SEMI")));
        stubLatestFormulas(latest);
        WorkStandardRequestVO payload = request();
        payload.getFormulaRows().get(0).setMaterialId(2L);
        payload.getFormulaRows().get(0).setBomType("SEMI");

        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, payload))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("순환 참조되는 반제품은 배합비에 추가할 수 없습니다.");

        verify(dao, never()).insertWorkStandardHeader(any());
    }

    @Test
    void rejectsSemiRowThatIsTheItemItself() throws Exception {
        stubLatestFormulas(new HashMap<Long, List<WorkStandardFormulaVO>>());
        WorkStandardRequestVO payload = request();
        payload.getFormulaRows().get(0).setMaterialId(3L);
        payload.getFormulaRows().get(0).setBomType("SEMI");

        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, payload))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("순환 참조되는 반제품은 배합비에 추가할 수 없습니다.");
    }

    @Test
    void rejectsCycleThatOnlyAppearsBelowTheFirstLevel() throws Exception {
        Map<Long, List<WorkStandardFormulaVO>> latest = new HashMap<Long, List<WorkStandardFormulaVO>>();
        latest.put(2L, Collections.singletonList(semiFormula(7L, "SEMI")));
        latest.put(7L, Collections.singletonList(semiFormula(3L, "SEMI")));
        stubLatestFormulas(latest);
        WorkStandardRequestVO payload = request();
        payload.getFormulaRows().get(0).setMaterialId(2L);
        payload.getFormulaRows().get(0).setBomType("SEMI");

        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, payload))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("순환 참조되는 반제품은 배합비에 추가할 수 없습니다.");
    }

    @Test
    void acceptsSemiChainThatNeverReturnsToTheItem() throws Exception {
        Map<Long, List<WorkStandardFormulaVO>> latest = new HashMap<Long, List<WorkStandardFormulaVO>>();
        latest.put(2L, Arrays.asList(semiFormula(7L, "SEMI"), semiFormula(8L, "PURCHASE")));
        latest.put(7L, Collections.singletonList(semiFormula(9L, "PURCHASE")));
        stubLatestFormulas(latest);
        when(dao.insertWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(DOCUMENT_ID);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class)))
                .thenReturn(header(workStandardNo(1L), UPDATED_AT));
        WorkStandardRequestVO payload = request();
        payload.getFormulaRows().get(0).setMaterialId(2L);
        payload.getFormulaRows().get(0).setBomType("SEMI");

        service.createWorkStandard(TENANT_ID, ACTOR_ID, payload);

        verify(dao).insertFormulaRows(org.mockito.ArgumentMatchers.argThat(
                batch -> "SEMI".equals(batch.getRows().get(0).getBomType())));
    }

    @Test
    void latestFormulaReturnsOnlyTheLatestRevisionRowsInOrder() throws Exception {
        Map<Long, List<WorkStandardFormulaVO>> latest = new HashMap<Long, List<WorkStandardFormulaVO>>();
        latest.put(2L, Arrays.asList(semiFormula(7L, "SEMI"), semiFormula(8L, "PURCHASE")));
        stubLatestFormulas(latest);

        List<WorkStandardFormulaVO> rows = service.getLatestFormula(TENANT_ID, 2L);

        assertThat(rows).extracting("materialId").containsExactly(7L, 8L);
        verify(dao).selectFormulaRows(org.mockito.ArgumentMatchers.argThat(
                key -> TENANT_ID.equals(key.getTenantId()) && Long.valueOf(1002L).equals(key.getWorkStandardId())));
    }

    @Test
    void latestFormulaIsEmptyWhenTheMaterialHasNoWorkStandard() throws Exception {
        stubLatestFormulas(new HashMap<Long, List<WorkStandardFormulaVO>>());

        assertThat(service.getLatestFormula(TENANT_ID, 2L)).isEmpty();

        verify(dao, never()).selectFormulaRows(any(WorkStandardKey.class));
    }

    @Test
    void latestFormulaRejectsMissingMaterialId() {
        assertThatThrownBy(() -> service.getLatestFormula(TENANT_ID, null))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.getLatestFormula(TENANT_ID, 0L))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void invalidDateRangeRejectsBeforeAnyBusinessWriteOrHistory() throws Exception {
        WorkStandardRequestVO payload = request();
        payload.setApplyEndDt(LocalDate.of(2026, 1, 1));

        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, payload))
                .isInstanceOf(IllegalArgumentException.class);

        verify(dao, never()).insertWorkStandardHeader(any());
        verifyNoInteractions(history);
    }

    @Test
    void inactiveDetailMaterialRejectsBeforeAnyBusinessWriteOrHistory() throws Exception {
        when(dao.selectActiveMaterial(any(WorkStandardReferenceCondition.class)))
                .thenReturn(Boolean.TRUE, Boolean.FALSE);

        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, request()))
                .isInstanceOf(IllegalArgumentException.class);

        verify(dao, never()).insertWorkStandardHeader(any());
        verifyNoInteractions(history);
    }

    @Test
    void updateRejectsInactiveHeaderMaterialBeforeMutationOrHistory() throws Exception {
        when(dao.selectWorkStandardHeaderForUpdate(any(WorkStandardKey.class)))
                .thenReturn(header("WS-21", UPDATED_AT));
        when(dao.selectActiveMaterial(any(WorkStandardReferenceCondition.class))).thenReturn(Boolean.FALSE);
        WorkStandardRequestVO payload = request();
        payload.setExpectedUpdatedAt(UPDATED_AT);

        assertThatThrownBy(() -> service.updateWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload))
                .isInstanceOf(IllegalArgumentException.class);

        verify(dao, never()).updateWorkStandardHeader(any());
        verify(dao, never()).deleteProcessRows(any());
        verifyNoInteractions(history);
    }

    @Test
    void childCreateStoresOwnProcessRowsAndReturnsTheFixedGroupSourceRevision() throws Exception {
        stubChildHierarchy();
        WorkStandardHeaderVO childHeader = header("WS-21", UPDATED_AT);
        childHeader.setItemKind("child");
        childHeader.setGroupMaterialId(2L);
        childHeader.setGroupRevision((short) 1);
        WorkStandardHeaderVO groupHeader = header("WS-GROUP", UPDATED_AT);
        groupHeader.setWorkStandardId(20L);
        groupHeader.setMaterialId(2L);
        groupHeader.setMaterialName("품군");
        groupHeader.setRevision((short) 1);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class))).thenReturn(childHeader);
        when(dao.selectWorkStandardHeaderByMaterialId(any(WorkStandardReferenceCondition.class)))
                .thenAnswer(invocation -> {
                    WorkStandardReferenceCondition condition = invocation.getArgument(0);
                    return Long.valueOf(2L).equals(condition.getReferenceId()) ? groupHeader : null;
                });
        WorkStandardProcessVO inheritedProcess = processRow(1);
        when(dao.selectProcessRows(any(WorkStandardKey.class)))
                .thenReturn(Collections.<WorkStandardProcessVO>emptyList(),
                        Collections.singletonList(inheritedProcess));
        when(dao.selectFormulaRows(any(WorkStandardKey.class)))
                .thenReturn(Collections.emptyList(), Collections.singletonList(formulaRow(1)));
        when(dao.selectSubMaterialRows(any(WorkStandardKey.class))).thenReturn(Collections.emptyList());
        when(dao.selectSetProductRows(any(WorkStandardKey.class))).thenReturn(Collections.emptyList());
        when(dao.insertWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(DOCUMENT_ID);
        WorkStandardRequestVO payload = request();
        payload.setProcessRows(Collections.singletonList(payload.getProcessRows().get(0)));
        payload.setFormulaRows(Collections.emptyList());
        payload.setSubMaterialRows(Collections.emptyList());
        payload.setSetProductRows(Collections.emptyList());

        WorkStandardAggregateVO created = service.createWorkStandard(TENANT_ID, ACTOR_ID, payload);

        assertThat(created.getHeader().getItemKind()).isEqualTo("child");
        assertThat(created.getHeader().getGroupMaterialId()).isEqualTo(2L);
        assertThat(created.getHeader().getGroupRevision()).isEqualTo((short) 1);
        assertThat(created.getFormulaRows()).isEmpty();
        assertThat(created.getGroupSource().getMaterialId()).isEqualTo(2L);
        assertThat(created.getGroupSource().getRevision()).isEqualTo((short) 1);
        verify(dao).insertWorkStandardHeader(org.mockito.ArgumentMatchers.argThat(header ->
                "child".equals(header.getItemKind())
                        && Long.valueOf(2L).equals(header.getGroupMaterialId())
                        && Short.valueOf((short) 1).equals(header.getGroupRevision())));
        verify(dao).insertProcessRows(any());
        verify(dao, never()).insertFormulaRows(any());
    }

    @Test
    void childFormulaRowsAreRejectedInsteadOfPersistingInheritedFormula() throws Exception {
        stubChildHierarchy();
        when(dao.selectWorkStandardHeaderByMaterialId(any(WorkStandardReferenceCondition.class)))
                .thenReturn(null);
        WorkStandardRequestVO payload = request();
        payload.setProcessRows(Collections.emptyList());
        payload.setSubMaterialRows(Collections.emptyList());
        payload.setSetProductRows(Collections.emptyList());

        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, payload))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("품규 자체 배합비는 저장할 수 없습니다.");

        verify(dao, never()).insertWorkStandardHeader(any());
        verifyNoInteractions(history);
    }

    @Test
    void duplicateMaterialCreateReturnsConflictWithoutWritingOrHistory() throws Exception {
        when(dao.selectWorkStandardHeaderByMaterialId(any(WorkStandardReferenceCondition.class)))
                .thenReturn(header("WS-21", UPDATED_AT));

        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, request()))
                .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                        assertThat(ex.getStatus()).isEqualTo(HttpStatus.CONFLICT));

        verify(dao, never()).insertWorkStandardHeader(any());
        verifyNoInteractions(history);
    }

    @Test
    void databaseDuplicateRaceIsAlsoReportedAsConflict() throws Exception {
        when(dao.insertWorkStandardHeader(any(WorkStandardHeaderVO.class)))
                .thenThrow(new DuplicateKeyException("duplicate material"));

        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, request()))
                .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                        assertThat(ex.getStatus()).isEqualTo(HttpStatus.CONFLICT));

        verifyNoInteractions(history);
    }

    @Test
    void staleExpectedUpdatedAtReturnsConflictBeforeMutation() throws Exception {
        when(dao.selectWorkStandardHeaderForUpdate(any(WorkStandardKey.class)))
                .thenReturn(header("WS-21", UPDATED_AT));
        WorkStandardRequestVO payload = request();
        payload.setExpectedUpdatedAt(UPDATED_AT.minusSeconds(1));

        assertThatThrownBy(() -> service.updateWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload))
                .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                        assertThat(ex.getStatus()).isEqualTo(HttpStatus.CONFLICT));

        verify(dao, never()).updateWorkStandardHeader(any());
        verify(dao, never()).deleteProcessRows(any());
        verifyNoInteractions(history);
    }

    @Test
    void zeroUpdatedRowsIsReportedAsStaleConflict() throws Exception {
        when(dao.selectWorkStandardHeaderForUpdate(any(WorkStandardKey.class)))
                .thenReturn(header("WS-21", UPDATED_AT));
        when(dao.updateWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(0);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class)))
                .thenReturn(header("WS-21", UPDATED_AT));
        when(dao.selectProcessRows(any())).thenReturn(Collections.emptyList());
        when(dao.selectFormulaRows(any())).thenReturn(Collections.emptyList());
        when(dao.selectSubMaterialRows(any())).thenReturn(Collections.emptyList());
        when(dao.selectSetProductRows(any())).thenReturn(Collections.emptyList());
        WorkStandardRequestVO payload = request();
        payload.setExpectedUpdatedAt(UPDATED_AT);

        assertThatThrownBy(() -> service.updateWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload))
                .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                        assertThat(ex.getStatus()).isEqualTo(HttpStatus.CONFLICT));

        verify(dao, never()).deleteProcessRows(any());
        verifyNoInteractions(history);
    }

    @Test
    void failedDetailWriteDoesNotRecordCreateHistory() throws Exception {
        when(dao.insertWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(DOCUMENT_ID);
        when(dao.insertFormulaRows(any())).thenThrow(new IllegalStateException("detail insert failed"));

        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, request()))
                .isInstanceOf(IllegalStateException.class);

        verify(dao).insertWorkStandardHeader(any(WorkStandardHeaderVO.class));
        verify(dao).insertProcessRows(any());
        verify(history, never()).recordCreate(any(), any(), any(), any(), any(), any());
    }

    @Test
    void updateRecordsAGroupSourceConflictAs409WithoutDeleting() throws Exception {
        WorkStandardHeaderVO source = header("WS-21", UPDATED_AT);
        WorkStandardHeaderVO dependent = header("WS-22", UPDATED_AT);
        dependent.setWorkStandardId(22L);
        dependent.setMaterialId(22L);
        dependent.setGroupMaterialId(source.getMaterialId());
        when(dao.selectWorkStandardHeaderForUpdate(any(WorkStandardKey.class))).thenReturn(source);
        when(dao.selectWorkStandardList(any(WorkStandardSearchCondition.class)))
                .thenReturn(Arrays.asList(source, dependent));

        assertThatThrownBy(() -> service.deleteWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID))
                .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                        assertThat(ex.getStatus()).isEqualTo(HttpStatus.CONFLICT));

        verify(dao, never()).deleteWorkStandardHeader(any(WorkStandardKey.class));
        verify(dao, never()).deleteProcessRows(any());
        verifyNoInteractions(history);
    }

    @Test
    void deleteRemovesAllDetailsAndRecordsTheAggregateBeforeSnapshot() throws Exception {
        WorkStandardHeaderVO existing = header("WS-21", UPDATED_AT);
        when(dao.selectWorkStandardHeaderForUpdate(any(WorkStandardKey.class))).thenReturn(existing);
        when(dao.selectWorkStandardList(any(WorkStandardSearchCondition.class)))
                .thenReturn(Collections.singletonList(existing));
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class))).thenReturn(existing);
        when(dao.selectProcessRows(any())).thenReturn(Collections.singletonList(processRow(1)));
        when(dao.selectFormulaRows(any())).thenReturn(Collections.singletonList(formulaRow(1)));
        when(dao.selectSubMaterialRows(any())).thenReturn(Collections.singletonList(subMaterialRow(1)));
        when(dao.selectSetProductRows(any())).thenReturn(Collections.singletonList(setProductRow(1)));
        when(dao.deleteWorkStandardHeader(any(WorkStandardKey.class))).thenReturn(1);

        service.deleteWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID);

        verify(dao).deleteProcessRows(org.mockito.ArgumentMatchers.argThat(
                key -> TENANT_ID.equals(key.getTenantId()) && DOCUMENT_ID.equals(key.getWorkStandardId())));
        verify(dao).deleteFormulaRows(org.mockito.ArgumentMatchers.argThat(
                key -> TENANT_ID.equals(key.getTenantId()) && DOCUMENT_ID.equals(key.getWorkStandardId())));
        verify(dao).deleteSubMaterialRows(org.mockito.ArgumentMatchers.argThat(
                key -> TENANT_ID.equals(key.getTenantId()) && DOCUMENT_ID.equals(key.getWorkStandardId())));
        verify(dao).deleteSetProductRows(org.mockito.ArgumentMatchers.argThat(
                key -> TENANT_ID.equals(key.getTenantId()) && DOCUMENT_ID.equals(key.getWorkStandardId())));
        verify(dao).deleteWorkStandardHeader(org.mockito.ArgumentMatchers.argThat(
                key -> TENANT_ID.equals(key.getTenantId()) && DOCUMENT_ID.equals(key.getWorkStandardId())));
        verify(history).recordDelete(eq(ChangeDoc.WORK_STANDARD), eq(TENANT_ID), eq("9"), eq(DOCUMENT_ID),
                eq("WS-21"), org.mockito.ArgumentMatchers.argThat(snapshot ->
                        snapshot instanceof WorkStandardAggregateVO
                                && ((WorkStandardAggregateVO) snapshot).getProcessRows().size() == 1
                                && ((WorkStandardAggregateVO) snapshot).getFormulaRows().size() == 1
                                && ((WorkStandardAggregateVO) snapshot).getSubMaterialRows().size() == 1
                                && ((WorkStandardAggregateVO) snapshot).getSetProductRows().size() == 1));
    }

    @Test
    void listAndDetailMethodsAreTenantScoped() throws Exception {
        WorkStandardSearchCondition condition = new WorkStandardSearchCondition();
        when(dao.selectWorkStandardList(any(WorkStandardSearchCondition.class)))
                .thenReturn(Collections.emptyList());
        service.listWorkStandards(TENANT_ID, condition);
        verify(dao).selectWorkStandardList(org.mockito.ArgumentMatchers.argThat(
                value -> TENANT_ID.equals(value.getTenantId())));

        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class))).thenReturn(header("WS-21", UPDATED_AT));
        when(dao.selectProcessRows(any())).thenReturn(Collections.emptyList());
        when(dao.selectFormulaRows(any())).thenReturn(Collections.emptyList());
        when(dao.selectSubMaterialRows(any())).thenReturn(Collections.emptyList());
        when(dao.selectSetProductRows(any())).thenReturn(Collections.emptyList());
        service.getWorkStandard(TENANT_ID, DOCUMENT_ID);
        verify(dao).selectWorkStandardHeaderById(org.mockito.ArgumentMatchers.argThat(
                key -> TENANT_ID.equals(key.getTenantId()) && DOCUMENT_ID.equals(key.getWorkStandardId())));
    }

    private static final Long REVISION_ID = 22L;

    @Test
    void reviseWorkStandard_createsNextRevisionAndClosesPrevious() throws Exception {
        WorkStandardHeaderVO base = header("WS-21", UPDATED_AT);
        base.setApplyEndDt(null);
        WorkStandardHeaderVO revised = header(workStandardNo(1L), UPDATED_AT.plusMinutes(1));
        revised.setWorkStandardId(REVISION_ID);
        revised.setRevision((short) 2);
        revised.setChangeTypeCode("FORMULA_CHANGE");
        revised.setChangeReason("배합비 조정");
        stubRevisionBase(base, revised);
        WorkStandardProcessVO baseProcess = processRow(1);
        baseProcess.setProcessDetailId(101L);
        WorkStandardAggregateVO baseAggregate = aggregate(base, Collections.singletonList(baseProcess),
                Collections.singletonList(formulaRow(1)), Collections.singletonList(subMaterialRow(1)),
                Collections.singletonList(setProductRow(1)));
        stubAggregateRows(baseAggregate);
        when(dao.insertWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(REVISION_ID);
        when(dao.updatePreviousRevisionEndDate(any(WorkStandardHeaderVO.class))).thenReturn(1);
        WorkStandardRequestVO payload = requestWithDetailIds(101L, null, null, null);
        payload.setChangeType("FORMULA_CHANGE");
        payload.setManagementNo(" MGMT-22 ");
        payload.setChangeReason("  배합비 조정  ");
        payload.setApplyStartDt(LocalDate.of(2027, 1, 1));
        payload.setApplyEndDt(null);
        payload.setExpectedUpdatedAt(UPDATED_AT);

        WorkStandardAggregateVO result = service.reviseWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload);

        assertThat(result.getHeader().getWorkStandardId()).isEqualTo(REVISION_ID);
        verify(dao).insertWorkStandardHeader(org.mockito.ArgumentMatchers.argThat(value ->
                value.getRevision() == (short) 2
                        && Long.valueOf(3L).equals(value.getMaterialId())
                        && "single".equals(value.getItemKind())
                        && "FORMULA_CHANGE".equals(value.getChangeTypeCode())
                        && "MGMT-22".equals(value.getManagementNo())
                        && "배합비 조정".equals(value.getChangeReason())
                        && workStandardNo(1L).equals(value.getWorkStandardNo())));
        verify(dao).updatePreviousRevisionEndDate(org.mockito.ArgumentMatchers.argThat(value ->
                DOCUMENT_ID.equals(value.getWorkStandardId())
                        && TENANT_ID.equals(value.getTenantId())
                        && ACTOR_ID.equals(value.getActorId())
                        && LocalDate.of(2026, 12, 31).equals(value.getApplyEndDt())));
        verify(dao).insertProcessRows(org.mockito.ArgumentMatchers.argThat(batch ->
                REVISION_ID.equals(batch.getWorkStandardId())
                        && batch.getRows().size() == 1
                        && batch.getRows().get(0).getProcessDetailId() == null
                        && REVISION_ID.equals(batch.getRows().get(0).getWorkStandardId())));
        verify(dao, never()).shiftProcessSortSequences(any());
        verify(dao, never()).deleteProcessRowsExceptIds(any());
        verify(dao, never()).updateWorkStandardHeader(any());
        verify(history).recordCreate(ChangeDoc.WORK_STANDARD, TENANT_ID, "9", REVISION_ID,
                workStandardNo(1L), result);
        verify(history).recordUpdate(eq(ChangeDoc.WORK_STANDARD), eq(TENANT_ID), eq("9"), eq(DOCUMENT_ID),
                eq("WS-21"), any(), any());
    }

    @Test
    void reviseWorkStandard_keepsPreviousEndDateWhenItEndsBeforeNewStart() throws Exception {
        WorkStandardHeaderVO base = header("WS-21", UPDATED_AT);
        base.setApplyEndDt(LocalDate.of(2026, 12, 20));
        WorkStandardHeaderVO revised = header(workStandardNo(1L), UPDATED_AT);
        revised.setWorkStandardId(REVISION_ID);
        stubRevisionBase(base, revised);
        stubAggregateRows(aggregate(base, Collections.emptyList(), Collections.emptyList(),
                Collections.emptyList(), Collections.emptyList()));
        when(dao.insertWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(REVISION_ID);

        service.reviseWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, revisionRequest(LocalDate.of(2027, 1, 1)));

        verify(dao, never()).updatePreviousRevisionEndDate(any());
        verify(history, never()).recordUpdate(any(), any(), any(), any(), any(), any(), any());
        verify(dao).insertWorkStandardHeader(org.mockito.ArgumentMatchers.argThat(value ->
                "".equals(value.getChangeReason()) && value.getRevision() == (short) 2));
    }

    @Test
    void reviseWorkStandard_rejectsNewChangeType() throws Exception {
        WorkStandardRequestVO payload = revisionRequest(LocalDate.of(2027, 1, 1));
        payload.setChangeType(" NEW ");

        assertThatThrownBy(() -> service.reviseWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("버전 갱신에는 신규등록 변경구분을 사용할 수 없습니다.");

        verify(dao, never()).insertWorkStandardHeader(any());
        verifyNoInteractions(history);
    }

    @Test
    void reviseWorkStandard_rejectsInactiveChangeType() throws Exception {
        stubRevisionBase(header("WS-21", UPDATED_AT), null);
        stubAggregateRows(aggregate(header("WS-21", UPDATED_AT), Collections.emptyList(),
                Collections.emptyList(), Collections.emptyList(), Collections.emptyList()));
        when(dao.selectActiveCommonCode(any(WorkStandardReferenceCondition.class))).thenReturn(Boolean.FALSE);

        assertThatThrownBy(() -> service.reviseWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID,
                revisionRequest(LocalDate.of(2027, 1, 1))))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("사용할 수 없는 변경구분입니다.");

        verify(dao, never()).insertWorkStandardHeader(any());
        verify(dao, never()).updatePreviousRevisionEndDate(any());
        verifyNoInteractions(history);
    }

    @Test
    void reviseWorkStandard_rejectsNonLatestBase() throws Exception {
        WorkStandardHeaderVO latest = header("WS-22", UPDATED_AT);
        latest.setWorkStandardId(REVISION_ID);
        latest.setRevision((short) 2);
        when(dao.selectWorkStandardHeaderForUpdate(any(WorkStandardKey.class)))
                .thenReturn(header("WS-21", UPDATED_AT));
        when(dao.selectWorkStandardHeaderByMaterialId(any(WorkStandardReferenceCondition.class)))
                .thenReturn(latest);

        assertThatThrownBy(() -> service.reviseWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID,
                revisionRequest(LocalDate.of(2027, 1, 1))))
                .isInstanceOfSatisfying(ResponseStatusException.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(ex.getReason()).isEqualTo("최신 버전에서만 버전 갱신할 수 있습니다. 다시 조회해 주세요.");
                });

        verify(dao, never()).insertWorkStandardHeader(any());
        verify(dao, never()).updatePreviousRevisionEndDate(any());
        verifyNoInteractions(history);
    }

    @Test
    void reviseWorkStandard_staleExpectedUpdatedAt_throwsConflict() throws Exception {
        stubRevisionBase(header("WS-21", UPDATED_AT), null);
        WorkStandardRequestVO payload = revisionRequest(LocalDate.of(2027, 1, 1));
        payload.setExpectedUpdatedAt(UPDATED_AT.minusSeconds(1));

        assertThatThrownBy(() -> service.reviseWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload))
                .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                        assertThat(ex.getStatus()).isEqualTo(HttpStatus.CONFLICT));

        verify(dao, never()).insertWorkStandardHeader(any());
        verify(dao, never()).updatePreviousRevisionEndDate(any());
        verifyNoInteractions(history);
    }

    @Test
    void reviseWorkStandard_requiresExpectedUpdatedAt() throws Exception {
        WorkStandardRequestVO payload = revisionRequest(LocalDate.of(2027, 1, 1));
        payload.setExpectedUpdatedAt(null);

        assertThatThrownBy(() -> service.reviseWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload))
                .isInstanceOf(IllegalArgumentException.class);

        verify(dao, never()).selectWorkStandardHeaderForUpdate(any());
    }

    @Test
    void reviseWorkStandard_missingBase_throwsNotFound() throws Exception {
        when(dao.selectWorkStandardHeaderForUpdate(any(WorkStandardKey.class))).thenReturn(null);

        assertThatThrownBy(() -> service.reviseWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID,
                revisionRequest(LocalDate.of(2027, 1, 1))))
                .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                        assertThat(ex.getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void reviseWorkStandard_rejectsMaterialChange() throws Exception {
        stubRevisionBase(header("WS-21", UPDATED_AT), null);
        WorkStandardRequestVO payload = revisionRequest(LocalDate.of(2027, 1, 1));
        payload.setMaterialId(99L);

        assertThatThrownBy(() -> service.reviseWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("버전 갱신 시 품목은 변경할 수 없습니다.");
        verify(dao, never()).insertWorkStandardHeader(any());
    }

    @Test
    void reviseWorkStandard_rejectsStartDateNotAfterPreviousStart() throws Exception {
        for (LocalDate start : new LocalDate[] {LocalDate.of(2026, 12, 1), LocalDate.of(2026, 11, 30)}) {
            stubRevisionBase(header("WS-21", UPDATED_AT), null);
            WorkStandardRequestVO payload = revisionRequest(start);
            payload.setApplyEndDt(null);

            assertThatThrownBy(() -> service.reviseWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessage("새 버전의 적용시작일은 이전 버전의 적용시작일(2026-12-01)보다 이후여야 합니다.");
        }
        verify(dao, never()).insertWorkStandardHeader(any());
        verify(dao, never()).updatePreviousRevisionEndDate(any());
        verifyNoInteractions(history);
    }

    @Test
    void reviseWorkStandard_rejectsTooLongChangeReason() throws Exception {
        WorkStandardRequestVO payload = revisionRequest(LocalDate.of(2027, 1, 1));
        payload.setChangeReason(new String(new char[501]).replace('\0', 'A'));

        assertThatThrownBy(() -> service.reviseWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("변경사유는 500자 이하여야 합니다.");
        verify(dao, never()).selectWorkStandardHeaderForUpdate(any());
    }

    @Test
    void reviseWorkStandard_rejectsDetailIdsOutsideBaseRevision() throws Exception {
        WorkStandardHeaderVO base = header("WS-21", UPDATED_AT);
        stubRevisionBase(base, null);
        stubAggregateRows(aggregate(base, Collections.singletonList(processRow(1)),
                Collections.emptyList(), Collections.emptyList(), Collections.emptyList()));
        WorkStandardRequestVO payload = requestWithDetailIds(999L, null, null, null);
        payload.setChangeType("FORMULA_CHANGE");
        payload.setApplyStartDt(LocalDate.of(2027, 1, 1));
        payload.setApplyEndDt(null);
        payload.setExpectedUpdatedAt(UPDATED_AT);

        assertThatThrownBy(() -> service.reviseWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload))
                .isInstanceOf(IllegalArgumentException.class);
        verify(dao, never()).insertWorkStandardHeader(any());
        verify(dao, never()).updatePreviousRevisionEndDate(any());
    }

    @Test
    void reviseWorkStandard_concurrentRevisionDuplicate_throwsConflict() throws Exception {
        WorkStandardHeaderVO base = header("WS-21", UPDATED_AT);
        stubRevisionBase(base, null);
        stubAggregateRows(aggregate(base, Collections.emptyList(), Collections.emptyList(),
                Collections.emptyList(), Collections.emptyList()));
        when(dao.updatePreviousRevisionEndDate(any(WorkStandardHeaderVO.class))).thenReturn(1);
        when(dao.insertWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenThrow(
                new DuplicateKeyException("duplicate key value violates unique constraint "
                        + "\"uq_co_work_standard_hd_tenant_material_revision\""));

        assertThatThrownBy(() -> service.reviseWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID,
                revisionRequest(LocalDate.of(2027, 1, 1))))
                .isInstanceOfSatisfying(ResponseStatusException.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(ex.getReason()).isEqualTo("최신 버전에서만 버전 갱신할 수 있습니다. 다시 조회해 주세요.");
                });
        verifyNoInteractions(history);
    }

    @Test
    void reviseWorkStandard_duplicateManagementNo_throwsConflict() throws Exception {
        WorkStandardHeaderVO base = header("WS-21", UPDATED_AT);
        stubRevisionBase(base, null);
        stubAggregateRows(aggregate(base, Collections.emptyList(), Collections.emptyList(),
                Collections.emptyList(), Collections.emptyList()));
        when(dao.insertWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenThrow(
                new DuplicateKeyException("duplicate key value violates unique constraint "
                        + "\"uq_co_work_standard_hd_tenant_management_no\""));

        assertThatThrownBy(() -> service.reviseWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID,
                revisionRequest(LocalDate.of(2027, 1, 1))))
                .isInstanceOfSatisfying(ResponseStatusException.class, ex ->
                        assertThat(ex.getReason()).isEqualTo("이미 사용 중인 관리번호입니다."));
        verifyNoInteractions(history);
    }

    @Test
    void reviseWorkStandard_failedDetailWriteDoesNotRecordHistory() throws Exception {
        WorkStandardHeaderVO base = header("WS-21", UPDATED_AT);
        stubRevisionBase(base, null);
        stubAggregateRows(aggregate(base, Collections.emptyList(), Collections.emptyList(),
                Collections.emptyList(), Collections.emptyList()));
        when(dao.insertWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(REVISION_ID);
        when(dao.insertSetProductRows(any())).thenThrow(new IllegalStateException("detail insert failed"));

        assertThatThrownBy(() -> service.reviseWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID,
                revisionRequest(LocalDate.of(2027, 1, 1))))
                .isInstanceOf(IllegalStateException.class);
        verifyNoInteractions(history);
    }

    @Test
    void reviseWorkStandard_childCopiesGroupReferenceFromBase() throws Exception {
        stubChildHierarchy();
        WorkStandardHeaderVO base = header("WS-21", UPDATED_AT);
        base.setItemKind("child");
        base.setGroupMaterialId(2L);
        base.setGroupRevision((short) 1);
        when(dao.selectWorkStandardHeaderForUpdate(any(WorkStandardKey.class))).thenReturn(base);
        when(dao.selectWorkStandardHeaderByMaterialId(any(WorkStandardReferenceCondition.class)))
                .thenAnswer(invocation -> {
                    WorkStandardReferenceCondition condition = invocation.getArgument(0);
                    return Long.valueOf(3L).equals(condition.getReferenceId()) ? base : null;
                });
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class))).thenReturn(base);
        stubAggregateRows(aggregate(base, Collections.emptyList(), Collections.emptyList(),
                Collections.emptyList(), Collections.emptyList()));
        when(dao.insertWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(REVISION_ID);
        WorkStandardRequestVO payload = revisionRequest(LocalDate.of(2027, 1, 1));
        payload.setFormulaRows(Collections.emptyList());

        service.reviseWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload);

        verify(dao).insertWorkStandardHeader(org.mockito.ArgumentMatchers.argThat(value ->
                "child".equals(value.getItemKind())
                        && Long.valueOf(2L).equals(value.getGroupMaterialId())
                        && Short.valueOf((short) 1).equals(value.getGroupRevision())));
    }

    @Test
    void childDetailShowsPinnedGroupRevisionRowsAndReportsLatestRevision() throws Exception {
        WorkStandardHeaderVO childHeader = header("WS-21", UPDATED_AT);
        childHeader.setItemKind("child");
        childHeader.setGroupMaterialId(2L);
        childHeader.setGroupRevision((short) 1);
        WorkStandardHeaderVO pinned = header("WS-GROUP-1", UPDATED_AT);
        pinned.setWorkStandardId(20L);
        pinned.setMaterialId(2L);
        pinned.setRevision((short) 1);
        WorkStandardHeaderVO latest = header("WS-GROUP-2", UPDATED_AT);
        latest.setWorkStandardId(30L);
        latest.setMaterialId(2L);
        latest.setRevision((short) 3);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class))).thenReturn(childHeader);
        when(dao.selectWorkStandardHeaderByMaterialId(any(WorkStandardReferenceCondition.class))).thenReturn(latest);
        when(dao.selectWorkStandardHeaderByMaterialRevision(any(WorkStandardReferenceCondition.class)))
                .thenAnswer(invocation -> {
                    WorkStandardReferenceCondition condition = invocation.getArgument(0);
                    return Long.valueOf(2L).equals(condition.getReferenceId())
                            && Short.valueOf((short) 1).equals(condition.getRevision()) ? pinned : null;
                });
        when(dao.selectProcessRows(any(WorkStandardKey.class))).thenReturn(Collections.emptyList());
        when(dao.selectFormulaRows(any(WorkStandardKey.class))).thenReturn(Collections.emptyList());
        when(dao.selectSubMaterialRows(any(WorkStandardKey.class))).thenReturn(Collections.emptyList());
        when(dao.selectSetProductRows(any(WorkStandardKey.class))).thenReturn(Collections.emptyList());

        WorkStandardAggregateVO detail = service.getWorkStandard(TENANT_ID, DOCUMENT_ID);

        assertThat(detail.getGroupSource().getWorkStandardId()).isEqualTo(20L);
        assertThat(detail.getGroupSource().getRevision()).isEqualTo((short) 1);
        assertThat(detail.getGroupSource().getLatestRevision()).isEqualTo((short) 3);
        verify(dao).selectProcessRows(org.mockito.ArgumentMatchers.argThat(
                key -> Long.valueOf(20L).equals(key.getWorkStandardId())));
    }

    @Test
    void processRowsNoLongerCarryRemovedColumnsOrStoredInputMaterials() throws Exception {
        ObjectMapper mapper = new ObjectMapper().findAndRegisterModules();
        for (Object bean : new Object[] {new WorkStandardProcessVO(), new WorkStandardRequestVO.ProcessRow()}) {
            ObjectNode tree = mapper.valueToTree(bean);
            for (String removed : new String[] {"itemName", "box", "qty", "area", "workMinutes", "method", "place",
                    "equipment", "container"}) {
                assertThat(tree.has(removed)).as(bean.getClass().getSimpleName() + "." + removed).isFalse();
            }
        }
        assertThat(mapper.valueToTree(new WorkStandardRequestVO.ProcessRow()).has("inputMaterials")).isFalse();
    }

    @Test
    void createResolvesInputFormulaKeysToLinksInSortSeqOrderPerProcess() throws Exception {
        stubLinkSave();
        WorkStandardRequestVO payload = linkRequest();
        payload.getProcessRows().get(0).setInputFormulaKeys(Arrays.asList("k3", "k1"));
        payload.getProcessRows().get(1).setInputFormulaKeys(Collections.singletonList("k2"));

        service.createWorkStandard(TENANT_ID, ACTOR_ID, payload);

        org.mockito.ArgumentCaptor<WorkStandardProcessInputBatchVO> captor =
                org.mockito.ArgumentCaptor.forClass(WorkStandardProcessInputBatchVO.class);
        verify(dao).insertProcessInputs(captor.capture());
        WorkStandardProcessInputBatchVO batch = captor.getValue();
        assertThat(batch.getTenantId()).isEqualTo(TENANT_ID);
        assertThat(batch.getActorId()).isEqualTo(ACTOR_ID);
        assertThat(batch.getWorkStandardId()).isEqualTo(DOCUMENT_ID);
        assertThat(batch.getRows()).extracting(
                WorkStandardProcessInputVO::getProcessDetailId,
                WorkStandardProcessInputVO::getFormulaDetailId,
                WorkStandardProcessInputVO::getSortSeq)
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple(501L, 603L, 1),
                        org.assertj.core.groups.Tuple.tuple(501L, 601L, 2),
                        org.assertj.core.groups.Tuple.tuple(502L, 602L, 1));
        org.mockito.InOrder order = org.mockito.Mockito.inOrder(dao);
        order.verify(dao).insertFormulaRows(any());
        order.verify(dao).insertProcessInputs(any());
    }

    @Test
    void createWithoutInputKeysWritesNoLinksAndDoesNotReadRowsBack() throws Exception {
        stubLinkSave();

        service.createWorkStandard(TENANT_ID, ACTOR_ID, linkRequest());

        verify(dao, never()).insertProcessInputs(any());
    }

    @Test
    void unknownInputFormulaKeyIsRejected() throws Exception {
        WorkStandardRequestVO payload = linkRequest();
        payload.getProcessRows().get(0).setInputFormulaKeys(Collections.singletonList("stale"));

        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, payload))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("공정 투입원료는 배합비 항목에서 선택해 주세요.");
        verify(dao, never()).insertProcessRows(any());
    }

    @Test
    void sameFormulaKeyInTwoProcessRowsIsRejected() throws Exception {
        WorkStandardRequestVO payload = linkRequest();
        payload.getProcessRows().get(0).setInputFormulaKeys(Collections.singletonList("k1"));
        payload.getProcessRows().get(1).setInputFormulaKeys(Arrays.asList("k2", "k1"));

        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, payload))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("한 배합비 항목은 하나의 공정에만 투입할 수 있습니다.");
    }

    @Test
    void duplicateFormulaKeyInsideOneProcessRowIsRejected() throws Exception {
        WorkStandardRequestVO payload = linkRequest();
        payload.getProcessRows().get(0).setInputFormulaKeys(Arrays.asList("k1", "k1"));

        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, payload))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("한 공정에 같은 배합비 항목을 중복해서 선택할 수 없습니다.");
    }

    @Test
    void childItemCannotLinkInputFormulas() throws Exception {
        stubChildHierarchy();
        WorkStandardRequestVO payload = linkRequest();
        payload.setFormulaRows(Collections.<WorkStandardRequestVO.FormulaRow>emptyList());
        payload.getProcessRows().get(0).setInputFormulaKeys(Collections.singletonList("k1"));

        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, payload))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("공정 투입원료는 배합비 항목에서 선택해 주세요.");
        verify(dao, never()).insertProcessInputs(any());
    }

    @Test
    void duplicateFormulaClientKeysAreRejected() throws Exception {
        WorkStandardRequestVO payload = linkRequest();
        payload.getFormulaRows().get(1).setClientKey("k1");

        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, payload))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("배합비 항목 키가 중복되었습니다.");
        verify(dao, never()).insertFormulaRows(any());
    }

    @Test
    void inputOrderRulesRejectSeparatorsAndOverlongValuesAndNormalizeWhitespace() throws Exception {
        for (String bad : new String[] {"가>나", "가,나"}) {
            WorkStandardRequestVO payload = request();
            payload.getFormulaRows().get(0).setInputOrder(bad);
            assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, payload))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessage("배합비 투입순서에는 '>' 또는 ','를 사용할 수 없습니다.");
        }
        WorkStandardRequestVO tooLong = request();
        char[] chars = new char[101];
        Arrays.fill(chars, '가');
        tooLong.getFormulaRows().get(0).setInputOrder(new String(chars));
        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, tooLong))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("배합비 투입순서는 100자 이하여야 합니다.");
        verify(dao, never()).insertFormulaRows(any());

        stubLinkSave();
        WorkStandardRequestVO spaced = request();
        spaced.getFormulaRows().get(0).setInputOrder(" 가  나 ");
        service.createWorkStandard(TENANT_ID, ACTOR_ID, spaced);
        verify(dao).insertFormulaRows(org.mockito.ArgumentMatchers.argThat(
                batch -> batch.getRows().size() == 1 && "가 나".equals(batch.getRows().get(0).getInputOrder())));

        WorkStandardRequestVO exactly100 = request();
        Arrays.fill(chars, 0, 100, '나');
        exactly100.getFormulaRows().get(0).setInputOrder(new String(chars, 0, 100));
        service.createWorkStandard(TENANT_ID, ACTOR_ID, exactly100);
        verify(dao).insertFormulaRows(org.mockito.ArgumentMatchers.argThat(
                batch -> batch.getRows().size() == 1 && batch.getRows().get(0).getInputOrder().length() == 100));
    }

    @Test
    void readReturnsInputFormulaIdsInLinkOrderAndDistinctDerivedLabel() throws Exception {
        WorkStandardHeaderVO header = header("WS-21", UPDATED_AT);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class))).thenReturn(header);
        stubSavedRows();
        // 연결을 일부러 sort_seq 역순으로 돌려줘도 서비스가 순서를 보장한다.
        when(dao.selectProcessInputs(any(WorkStandardKey.class))).thenReturn(Arrays.asList(
                processInputLink(501L, 601L, 2), processInputLink(501L, 603L, 1),
                processInputLink(501L, 602L, 3), processInputLink(502L, 604L, 1)));

        WorkStandardAggregateVO result = service.getWorkStandard(TENANT_ID, DOCUMENT_ID);

        WorkStandardProcessVO first = result.getProcessRows().get(0);
        assertThat(first.getInputFormulaDetailIds()).containsExactly(603L, 601L, 602L);
        assertThat(first.getInputMaterials()).isEqualTo("나 > 가");
        WorkStandardProcessVO second = result.getProcessRows().get(1);
        assertThat(second.getInputFormulaDetailIds()).containsExactly(604L);
        assertThat(second.getInputMaterials()).isEqualTo("다");
    }

    @Test
    void readWithoutLinksReturnsEmptyIdsAndEmptyLabel() throws Exception {
        WorkStandardHeaderVO header = header("WS-21", UPDATED_AT);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class))).thenReturn(header);
        stubSavedRows();

        WorkStandardAggregateVO result = service.getWorkStandard(TENANT_ID, DOCUMENT_ID);

        assertThat(result.getProcessRows()).allSatisfy(row -> {
            assertThat(row.getInputFormulaDetailIds()).isEmpty();
            assertThat(row.getInputMaterials()).isEmpty();
        });
    }

    @Test
    void updateDeletesLinksBeforeRowDeletesAndRewritesThem() throws Exception {
        WorkStandardHeaderVO beforeHeader = header("WS-21", UPDATED_AT);
        WorkStandardHeaderVO afterHeader = header("WS-21", UPDATED_AT.plusMinutes(1));
        when(dao.selectWorkStandardHeaderForUpdate(any(WorkStandardKey.class))).thenReturn(beforeHeader);
        when(dao.updateWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(1);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class))).thenReturn(beforeHeader, afterHeader);
        stubSavedRows();
        WorkStandardRequestVO payload = linkRequest();
        payload.setExpectedUpdatedAt(UPDATED_AT);
        payload.getProcessRows().get(0).setInputFormulaKeys(Arrays.asList("k1", "k2"));

        service.updateWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload);

        org.mockito.InOrder order = org.mockito.Mockito.inOrder(dao);
        order.verify(dao).deleteProcessInputs(any(WorkStandardKey.class));
        order.verify(dao).deleteProcessRowsExceptIds(any());
        order.verify(dao).deleteFormulaRowsExceptIds(any());
        order.verify(dao).insertProcessRows(any());
        order.verify(dao).insertFormulaRows(any());
        order.verify(dao).insertProcessInputs(org.mockito.ArgumentMatchers.argThat(batch ->
                batch.getRows().size() == 2
                        && Long.valueOf(601L).equals(batch.getRows().get(0).getFormulaDetailId())
                        && Long.valueOf(602L).equals(batch.getRows().get(1).getFormulaDetailId())));
    }

    @Test
    void deleteRemovesLinksBeforeProcessAndFormulaRows() throws Exception {
        WorkStandardHeaderVO existing = header("WS-21", UPDATED_AT);
        when(dao.selectWorkStandardHeaderForUpdate(any(WorkStandardKey.class))).thenReturn(existing);
        when(dao.selectWorkStandardList(any(WorkStandardSearchCondition.class)))
                .thenReturn(Collections.singletonList(existing));
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class))).thenReturn(existing);
        when(dao.deleteWorkStandardHeader(any(WorkStandardKey.class))).thenReturn(1);

        service.deleteWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID);

        org.mockito.InOrder order = org.mockito.Mockito.inOrder(dao);
        order.verify(dao).deleteProcessInputs(any(WorkStandardKey.class));
        order.verify(dao).deleteProcessRows(any(WorkStandardKey.class));
        order.verify(dao).deleteFormulaRows(any(WorkStandardKey.class));
    }

    @Test
    void reviseCreatesLinksForTheNewRevisionIdsAndLeavesBaseLinksUntouched() throws Exception {
        WorkStandardHeaderVO base = header("WS-21", UPDATED_AT);
        base.setApplyEndDt(null);
        WorkStandardHeaderVO revised = header(workStandardNo(1L), UPDATED_AT.plusMinutes(1));
        revised.setWorkStandardId(REVISION_ID);
        revised.setRevision((short) 2);
        stubRevisionBase(base, revised);
        stubSavedRows();
        when(dao.insertWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(REVISION_ID);
        WorkStandardRequestVO payload = linkRequest();
        payload.setChangeType("FORMULA_CHANGE");
        payload.setManagementNo("MGMT-22");
        payload.setApplyStartDt(LocalDate.of(2027, 1, 1));
        payload.setApplyEndDt(null);
        payload.setExpectedUpdatedAt(UPDATED_AT);
        payload.getProcessRows().get(1).setInputFormulaKeys(Collections.singletonList("k3"));

        service.reviseWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload);

        verify(dao).insertProcessInputs(org.mockito.ArgumentMatchers.argThat(batch ->
                REVISION_ID.equals(batch.getWorkStandardId())
                        && batch.getRows().size() == 1
                        && Long.valueOf(502L).equals(batch.getRows().get(0).getProcessDetailId())
                        && Long.valueOf(603L).equals(batch.getRows().get(0).getFormulaDetailId())));
        verify(dao, never()).deleteProcessInputs(any(WorkStandardKey.class));
    }

    @Test
    void updateMapsKeysToIdsFollowingNewPositionsAfterReorderRemovalAndNewRow() throws Exception {
        WorkStandardHeaderVO beforeHeader = header("WS-21", UPDATED_AT);
        WorkStandardHeaderVO afterHeader = header("WS-21", UPDATED_AT.plusMinutes(1));
        when(dao.selectWorkStandardHeaderForUpdate(any(WorkStandardKey.class))).thenReturn(beforeHeader);
        when(dao.updateWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(1);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class))).thenReturn(beforeHeader, afterHeader);
        // 호출 순서: 수정 전 aggregate 조회, 저장 후 연결용 읽기, 수정 후 aggregate 조회
        java.util.List<WorkStandardProcessVO> processesBefore = Arrays.asList(
                processWithId(501L, 1), processWithId(502L, 2), processWithId(503L, 3));
        java.util.List<WorkStandardProcessVO> processesAfter = Arrays.asList(
                processWithId(503L, 1), processWithId(504L, 2), processWithId(501L, 3));
        java.util.List<WorkStandardFormulaVO> formulasBefore = Arrays.asList(
                formulaWithId(11L, 1, "가"), formulaWithId(12L, 2, "나"), formulaWithId(13L, 3, "다"));
        java.util.List<WorkStandardFormulaVO> formulasAfter = Arrays.asList(
                formulaWithId(13L, 1, "다"), formulaWithId(11L, 2, "가"), formulaWithId(14L, 3, "라"));
        when(dao.selectProcessRows(any(WorkStandardKey.class)))
                .thenReturn(processesBefore, processesAfter, processesAfter);
        when(dao.selectFormulaRows(any(WorkStandardKey.class)))
                .thenReturn(formulasBefore, formulasAfter, formulasAfter);
        when(dao.selectSubMaterialRows(any(WorkStandardKey.class))).thenReturn(Collections.emptyList());
        when(dao.selectSetProductRows(any(WorkStandardKey.class))).thenReturn(Collections.emptyList());

        WorkStandardRequestVO payload = linkRequest();
        payload.setExpectedUpdatedAt(UPDATED_AT);
        // 배합비: 13(kA)이 맨 앞, 11(kB), 12 삭제, 새 행(kC)
        Long[] formulaIds = {13L, 11L, null};
        String[] formulaKeys = {"kA", "kB", "kC"};
        String[] formulaPercents = {"50", "25", "25"};
        java.util.List<WorkStandardRequestVO.FormulaRow> formulaRows =
                new java.util.ArrayList<WorkStandardRequestVO.FormulaRow>();
        for (int i = 0; i < 3; i++) {
            WorkStandardRequestVO.FormulaRow row = payload.getFormulaRows().get(i);
            row.setFormulaDetailId(formulaIds[i]);
            row.setClientKey(formulaKeys[i]);
            row.setContentPercent(new BigDecimal(formulaPercents[i]));
            formulaRows.add(row);
        }
        payload.setFormulaRows(formulaRows);
        // 공정: 503, 새 행, 501 (502 삭제)
        WorkStandardRequestVO.ProcessRow p503 = payload.getProcessRows().get(0);
        p503.setProcessDetailId(503L);
        p503.setInputFormulaKeys(Arrays.asList("kC", "kA"));
        WorkStandardRequestVO.ProcessRow pNew = payload.getProcessRows().get(1);
        pNew.setInputFormulaKeys(Collections.singletonList("kB"));
        WorkStandardRequestVO.ProcessRow p501 = new WorkStandardRequestVO.ProcessRow();
        p501.setProcessDetailId(501L);
        p501.setProcessMapId(10L);
        p501.setDescription("세 번째 작업");
        payload.setProcessRows(Arrays.asList(p503, pNew, p501));

        service.updateWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload);

        org.mockito.ArgumentCaptor<WorkStandardProcessInputBatchVO> captor =
                org.mockito.ArgumentCaptor.forClass(WorkStandardProcessInputBatchVO.class);
        verify(dao).insertProcessInputs(captor.capture());
        assertThat(captor.getValue().getRows()).extracting(
                WorkStandardProcessInputVO::getProcessDetailId,
                WorkStandardProcessInputVO::getFormulaDetailId,
                WorkStandardProcessInputVO::getSortSeq)
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple(503L, 14L, 1),
                        org.assertj.core.groups.Tuple.tuple(503L, 13L, 2),
                        org.assertj.core.groups.Tuple.tuple(504L, 11L, 1));
    }

    private void stubUpdateWithExistingLinks(boolean firstHasLink) throws Exception {
        WorkStandardHeaderVO beforeHeader = header("WS-21", UPDATED_AT);
        WorkStandardHeaderVO afterHeader = header("WS-21", UPDATED_AT.plusMinutes(1));
        when(dao.selectWorkStandardHeaderForUpdate(any(WorkStandardKey.class))).thenReturn(beforeHeader);
        when(dao.updateWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(1);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class))).thenReturn(beforeHeader, afterHeader);
        stubSavedRows();
        if (firstHasLink) {
            when(dao.selectProcessInputs(any(WorkStandardKey.class))).thenReturn(
                    Collections.singletonList(processInputLink(501L, 601L, 1)));
        }
    }

    private WorkStandardRequestVO updatePayloadForExistingRows() {
        WorkStandardRequestVO payload = linkRequest();
        payload.setExpectedUpdatedAt(UPDATED_AT);
        payload.getProcessRows().get(0).setProcessDetailId(501L);
        payload.getProcessRows().get(1).setProcessDetailId(502L);
        return payload;
    }

    @Test
    void updateWithNullInputKeysOnLinkedRowIsRejectedWithoutDeletingLinks() throws Exception {
        stubUpdateWithExistingLinks(true);
        WorkStandardRequestVO payload = updatePayloadForExistingRows();
        payload.getProcessRows().get(0).setInputFormulaKeys(null);

        assertThatThrownBy(() -> service.updateWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("공정 투입원료 정보가 누락되었습니다. 화면을 새로고침한 뒤 다시 저장해 주세요.");
        verify(dao, never()).deleteProcessInputs(any(WorkStandardKey.class));
        verify(dao, never()).insertProcessInputs(any());
        verify(dao, never()).updateWorkStandardHeader(any(WorkStandardHeaderVO.class));
    }

    @Test
    void updateWithEmptyInputKeysClearsLinksOfThatRow() throws Exception {
        stubUpdateWithExistingLinks(true);
        WorkStandardRequestVO payload = updatePayloadForExistingRows();
        payload.getProcessRows().get(0).setInputFormulaKeys(Collections.<String>emptyList());

        service.updateWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload);

        verify(dao).deleteProcessInputs(any(WorkStandardKey.class));
        verify(dao, never()).insertProcessInputs(any());
    }

    @Test
    void updateWithNullInputKeysOnRowWithoutLinksSaves() throws Exception {
        stubUpdateWithExistingLinks(true);
        WorkStandardRequestVO payload = updatePayloadForExistingRows();
        payload.getProcessRows().get(0).setInputFormulaKeys(Collections.singletonList("k1"));
        payload.getProcessRows().get(1).setInputFormulaKeys(null);

        service.updateWorkStandard(TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload);

        verify(dao).deleteProcessInputs(any(WorkStandardKey.class));
        verify(dao).insertProcessInputs(any());
    }

    private WorkStandardProcessVO processWithId(Long id, int sequence) {
        WorkStandardProcessVO row = processRow(sequence);
        row.setProcessDetailId(id);
        return row;
    }

    private WorkStandardFormulaVO formulaWithId(Long id, int sequence, String inputOrder) {
        WorkStandardFormulaVO row = formulaRow(sequence);
        row.setFormulaDetailId(id);
        row.setInputOrder(inputOrder);
        return row;
    }

    private void stubLinkSave() throws Exception {
        when(dao.insertWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(DOCUMENT_ID);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class)))
                .thenReturn(header(workStandardNo(1L), UPDATED_AT));
        stubSavedRows();
        when(dao.insertProcessInputs(any())).thenReturn(1);
    }

    /** 저장 직후 DB에서 sort_seq 순으로 읽히는 행(공정 2건: 501·502, 배합비 4건: 601~604). */
    private void stubSavedRows() throws Exception {
        WorkStandardProcessVO first = processRow(1);
        first.setProcessDetailId(501L);
        WorkStandardProcessVO second = processRow(2);
        second.setProcessDetailId(502L);
        when(dao.selectProcessRows(any(WorkStandardKey.class))).thenAnswer(invocation -> {
            return Arrays.asList(first, second);
        });
        when(dao.selectFormulaRows(any(WorkStandardKey.class))).thenAnswer(invocation -> {
            return savedFormulaRows();
        });
        when(dao.selectSubMaterialRows(any(WorkStandardKey.class))).thenReturn(Collections.emptyList());
        when(dao.selectSetProductRows(any(WorkStandardKey.class))).thenReturn(Collections.emptyList());
    }

    private java.util.List<WorkStandardFormulaVO> savedFormulaRows() {
        String[] orders = {"가", "가", "나", "다"};
        java.util.List<WorkStandardFormulaVO> rows = new java.util.ArrayList<WorkStandardFormulaVO>();
        for (int i = 0; i < orders.length; i++) {
            WorkStandardFormulaVO row = formulaRow(i + 1);
            row.setFormulaDetailId(601L + i);
            row.setInputOrder(orders[i]);
            rows.add(row);
        }
        return rows;
    }

    private WorkStandardProcessInputVO processInputLink(Long processId, Long formulaId, int sortSeq) {
        WorkStandardProcessInputVO link = new WorkStandardProcessInputVO();
        link.setProcessDetailId(processId);
        link.setFormulaDetailId(formulaId);
        link.setSortSeq(sortSeq);
        return link;
    }

    /** 공정 2행 · 배합비 k1(가) k2(가) k3(나) k4(다) 4행(stubSavedRows의 저장 결과와 같은 순서). */
    private WorkStandardRequestVO linkRequest() {
        WorkStandardRequestVO payload = request();
        WorkStandardRequestVO.ProcessRow second = new WorkStandardRequestVO.ProcessRow();
        second.setProcessMapId(10L);
        second.setDescription("두 번째 작업");
        payload.setProcessRows(Arrays.asList(payload.getProcessRows().get(0), second));
        String[][] formulas = {{"k1", "가"}, {"k2", "가"}, {"k3", "나"}, {"k4", "다"}};
        java.util.List<WorkStandardRequestVO.FormulaRow> rows =
                new java.util.ArrayList<WorkStandardRequestVO.FormulaRow>();
        for (String[] formula : formulas) {
            WorkStandardRequestVO.FormulaRow row = new WorkStandardRequestVO.FormulaRow();
            row.setClientKey(formula[0]);
            row.setInputOrder(formula[1]);
            row.setMaterialId(4L);
            row.setContentPercent(new BigDecimal("25"));
            rows.add(row);
        }
        payload.setFormulaRows(rows);
        return payload;
    }

    private void stubRevisionBase(WorkStandardHeaderVO base, WorkStandardHeaderVO revised) throws Exception {
        when(dao.selectWorkStandardHeaderForUpdate(any(WorkStandardKey.class))).thenReturn(base);
        when(dao.selectWorkStandardHeaderByMaterialId(any(WorkStandardReferenceCondition.class))).thenReturn(base);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class))).thenAnswer(invocation -> {
            WorkStandardKey key = invocation.getArgument(0);
            return REVISION_ID.equals(key.getWorkStandardId()) && revised != null ? revised : base;
        });
    }

    private WorkStandardRequestVO revisionRequest(LocalDate applyStartDt) {
        WorkStandardRequestVO payload = request();
        payload.setChangeType("FORMULA_CHANGE");
        payload.setManagementNo("MGMT-22");
        payload.setApplyStartDt(applyStartDt);
        payload.setApplyEndDt(null);
        payload.setExpectedUpdatedAt(UPDATED_AT);
        return payload;
    }

    private WorkStandardRequestVO request() {
        WorkStandardRequestVO request = new WorkStandardRequestVO();
        request.setMaterialId(3L);
        request.setChangeType("NEW");
        request.setManagementNo("MGMT-21");
        request.setApplyStartDt(LocalDate.of(2026, 12, 1));
        request.setApplyEndDt(LocalDate.of(2026, 12, 31));
        request.setEstablishedDt(LocalDate.of(2026, 11, 1));
        request.setRevisedDt(LocalDate.of(2026, 12, 1));
        request.setProductionManagerId(31L);
        request.setResearcherId(32L);
        request.setSalesManagerId(33L);

        WorkStandardRequestVO.ProcessRow process = new WorkStandardRequestVO.ProcessRow();
        process.setProcessMapId(10L);
        process.setDescription("작업 설명");
        process.setImportant(Boolean.TRUE);
        request.setProcessRows(Collections.singletonList(process));

        WorkStandardRequestVO.FormulaRow formula = new WorkStandardRequestVO.FormulaRow();
        formula.setMaterialId(4L);
        formula.setInputOrder("가");
        formula.setContentPercent(new BigDecimal("100"));
        request.setFormulaRows(Collections.singletonList(formula));

        WorkStandardRequestVO.SubMaterialRow subMaterial = new WorkStandardRequestVO.SubMaterialRow();
        subMaterial.setMaterialId(5L);
        subMaterial.setRequiredQty(new BigDecimal("1"));
        request.setSubMaterialRows(Collections.singletonList(subMaterial));

        WorkStandardRequestVO.SetProductRow setProduct = new WorkStandardRequestVO.SetProductRow();
        setProduct.setMaterialId(6L);
        setProduct.setQty(new BigDecimal("3"));
        request.setSetProductRows(Collections.singletonList(setProduct));
        return request;
    }

    private WorkStandardHeaderVO header(String workStandardNo, LocalDateTime updatedAt) {
        WorkStandardHeaderVO header = new WorkStandardHeaderVO();
        header.setWorkStandardId(DOCUMENT_ID);
        header.setTenantId(TENANT_ID);
        header.setMaterialId(3L);
        header.setRevision((short) 1);
        header.setItemKind("single");
        header.setChangeTypeCode("NEW");
        header.setWorkStandardNo(workStandardNo);
        header.setManagementNo("MGMT-21");
        header.setApplyStartDt(LocalDate.of(2026, 12, 1));
        header.setUpdatedAt(updatedAt);
        return header;
    }

    private String workStandardNo(long sequence) {
        return "WS-" + LocalDate.now().format(java.time.format.DateTimeFormatter.BASIC_ISO_DATE)
                + "-" + String.format(java.util.Locale.ROOT, "%04d", sequence);
    }

    private WorkStandardAggregateVO aggregate(WorkStandardHeaderVO header,
            java.util.List<WorkStandardProcessVO> processRows,
            java.util.List<WorkStandardFormulaVO> formulaRows,
            java.util.List<WorkStandardSubMaterialVO> subMaterialRows,
            java.util.List<WorkStandardSetProductVO> setProductRows) {
        WorkStandardAggregateVO aggregate = new WorkStandardAggregateVO();
        aggregate.setHeader(header);
        aggregate.setProcessRows(processRows);
        aggregate.setFormulaRows(formulaRows);
        aggregate.setSubMaterialRows(subMaterialRows);
        aggregate.setSetProductRows(setProductRows);
        return aggregate;
    }

    private void stubAggregateRows(WorkStandardAggregateVO... aggregates) throws Exception {
        final AtomicInteger processIndex = new AtomicInteger();
        final AtomicInteger formulaIndex = new AtomicInteger();
        final AtomicInteger subMaterialIndex = new AtomicInteger();
        final AtomicInteger setProductIndex = new AtomicInteger();
        when(dao.selectProcessRows(any(WorkStandardKey.class))).thenAnswer(invocation ->
                aggregates[Math.min(processIndex.getAndIncrement(), aggregates.length - 1)].getProcessRows());
        when(dao.selectFormulaRows(any(WorkStandardKey.class))).thenAnswer(invocation ->
                aggregates[Math.min(formulaIndex.getAndIncrement(), aggregates.length - 1)].getFormulaRows());
        when(dao.selectSubMaterialRows(any(WorkStandardKey.class))).thenAnswer(invocation ->
                aggregates[Math.min(subMaterialIndex.getAndIncrement(), aggregates.length - 1)].getSubMaterialRows());
        when(dao.selectSetProductRows(any(WorkStandardKey.class))).thenAnswer(invocation ->
                aggregates[Math.min(setProductIndex.getAndIncrement(), aggregates.length - 1)].getSetProductRows());
    }

    private void stubChildHierarchy() throws Exception {
        when(materialDAO.selectMaterialById(anyMap())).thenAnswer(invocation -> {
            Map<String, Object> params = invocation.getArgument(0);
            MaterialInfoVO material = new MaterialInfoVO();
            if (Long.valueOf(3L).equals(params.get("materialId"))) {
                material.setParentAt("N");
                material.setParentMaterialId(2L);
            } else {
                material.setParentAt("Y");
            }
            material.setUnit("kg");
            // 요청 fixture에 셋트제품 행이 있으므로 셋트 구분으로 둔다(구분 검증은 별도 테스트).
            material.setMaterialDivisionCode("SET");
            return material;
        });
        when(dao.selectWorkStandardHeaderByMaterialId(any(WorkStandardReferenceCondition.class)))
                .thenAnswer(invocation -> {
                    WorkStandardReferenceCondition condition = invocation.getArgument(0);
                    if (!Long.valueOf(2L).equals(condition.getReferenceId())) {
                        return null;
                    }
                    WorkStandardHeaderVO groupHeader = header("WS-GROUP", UPDATED_AT);
                    groupHeader.setWorkStandardId(20L);
                    groupHeader.setMaterialId(2L);
                    groupHeader.setItemKind("group");
                    groupHeader.setRevision((short) 1);
                    return groupHeader;
                });
    }

    private WorkStandardProcessVO processRow(int sequence) {
        WorkStandardProcessVO row = new WorkStandardProcessVO();
        row.setSortSeq(sequence);
        return row;
    }

    private WorkStandardFormulaVO semiFormula(Long materialId, String bomType) {
        WorkStandardFormulaVO row = new WorkStandardFormulaVO();
        row.setMaterialId(materialId);
        row.setBomType(bomType);
        return row;
    }

    /** 원료별 최신 작업표준서의 배합비를 스텁한다. 작업표준서 ID는 1000 + 원료 ID. */
    private void stubLatestFormulas(Map<Long, List<WorkStandardFormulaVO>> formulasByMaterial) throws Exception {
        when(dao.selectWorkStandardHeaderByMaterialId(any(WorkStandardReferenceCondition.class)))
                .thenAnswer(invocation -> {
                    Long materialId = ((WorkStandardReferenceCondition) invocation.getArgument(0)).getReferenceId();
                    if (!formulasByMaterial.containsKey(materialId)) {
                        return null;
                    }
                    WorkStandardHeaderVO latest = header("WS-" + materialId, UPDATED_AT);
                    latest.setWorkStandardId(1000L + materialId);
                    latest.setMaterialId(materialId);
                    return latest;
                });
        when(dao.selectFormulaRows(any(WorkStandardKey.class))).thenAnswer(invocation -> {
            Long workStandardId = ((WorkStandardKey) invocation.getArgument(0)).getWorkStandardId();
            List<WorkStandardFormulaVO> rows = formulasByMaterial.get(workStandardId - 1000L);
            return rows == null ? Collections.<WorkStandardFormulaVO>emptyList() : rows;
        });
    }

    private WorkStandardFormulaVO formulaRow(int sequence) {
        WorkStandardFormulaVO row = new WorkStandardFormulaVO();
        row.setSortSeq(sequence);
        return row;
    }

    private WorkStandardSubMaterialVO subMaterialRow(int sequence) {
        WorkStandardSubMaterialVO row = new WorkStandardSubMaterialVO();
        row.setSortSeq(sequence);
        return row;
    }

    private WorkStandardSetProductVO setProductRow(int sequence) {
        WorkStandardSetProductVO row = new WorkStandardSetProductVO();
        row.setSortSeq(sequence);
        return row;
    }

    private WorkStandardRequestVO requestWithDetailIds(
            Long processId, Long formulaId, Long subMaterialId, Long setProductId) throws Exception {
        ObjectMapper mapper = new ObjectMapper().findAndRegisterModules()
                .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
        ObjectNode body = mapper.valueToTree(request());
        if (processId != null) {
            ((ObjectNode) body.withArray("processRows").get(0)).put("processDetailId", processId.longValue());
        }
        if (formulaId != null) {
            ((ObjectNode) body.withArray("formulaRows").get(0)).put("formulaDetailId", formulaId.longValue());
        }
        if (subMaterialId != null) {
            ((ObjectNode) body.withArray("subMaterialRows").get(0)).put("subMaterialDetailId", subMaterialId.longValue());
        }
        if (setProductId != null) {
            ((ObjectNode) body.withArray("setProductRows").get(0)).put("setProductDetailId", setProductId.longValue());
        }
        return mapper.treeToValue(body, WorkStandardRequestVO.class);
    }
}
