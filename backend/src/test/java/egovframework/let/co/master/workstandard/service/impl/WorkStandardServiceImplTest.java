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
                        && managementNo.equals(value.getManagementNo())));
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
    void createDoesNotPersistAClientSuppliedManagementNumber() throws Exception {
        when(dao.insertWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(DOCUMENT_ID);
        String managementNo = workStandardNo(1L);
        WorkStandardHeaderVO savedHeader = header(managementNo, UPDATED_AT);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class))).thenReturn(savedHeader);
        stubAggregateRows(aggregate(savedHeader, Collections.emptyList(), Collections.emptyList(),
                Collections.emptyList(), Collections.emptyList()));
        WorkStandardRequestVO payload = request();
        payload.setManagementNo("CLIENT-SUPPLIED");

        service.createWorkStandard(TENANT_ID, ACTOR_ID, payload);

        verify(dao).insertWorkStandardHeader(org.mockito.ArgumentMatchers.argThat(value ->
                value.getManagementNo() != null
                        && value.getManagementNo().matches("WS-\\d{8}-\\d{4}")
                        && !"CLIENT-SUPPLIED".equals(value.getManagementNo())));
        verify(idSequenceService).nextValue("WORK_STANDARD_NO", TENANT_ID.toString(),
                LocalDate.now().format(java.time.format.DateTimeFormatter.BASIC_ISO_DATE));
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
    void processQuantityAndWorkMinutesRejectFractionalValues() throws Exception {
        WorkStandardRequestVO quantityRequest = request();
        quantityRequest.getProcessRows().get(0).setQty(new BigDecimal("1.5"));
        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, quantityRequest))
                .isInstanceOf(IllegalArgumentException.class);

        WorkStandardRequestVO minutesRequest = request();
        minutesRequest.getProcessRows().get(0).setWorkMinutes(new BigDecimal("2.25"));
        assertThatThrownBy(() -> service.createWorkStandard(TENANT_ID, ACTOR_ID, minutesRequest))
                .isInstanceOf(IllegalArgumentException.class);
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
                        && "WS-21".equals(value.getManagementNo())));
        verify(dao).shiftProcessSortSequences(any(WorkStandardKey.class));
        verify(dao).shiftFormulaSortSequences(any(WorkStandardKey.class));
        verify(dao).shiftSubMaterialSortSequences(any(WorkStandardKey.class));
        verify(dao).shiftSetProductSortSequences(any(WorkStandardKey.class));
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
    void updateWithEmptyArraysDeletesEveryCollectionWithoutCallingDetailInserts() throws Exception {
        WorkStandardHeaderVO existing = header("WS-21", UPDATED_AT);
        when(dao.selectWorkStandardHeaderForUpdate(any(WorkStandardKey.class))).thenReturn(existing);
        when(dao.updateWorkStandardHeader(any(WorkStandardHeaderVO.class))).thenReturn(1);
        when(dao.selectWorkStandardHeaderById(any(WorkStandardKey.class)))
                .thenReturn(existing, header("WS-21", UPDATED_AT.plusMinutes(1)));
        WorkStandardAggregateVO before = aggregate(existing,
                Collections.singletonList(processRow(1)), Collections.singletonList(formulaRow(1)),
                Collections.singletonList(subMaterialRow(1)), Collections.singletonList(setProductRow(1)));
        WorkStandardAggregateVO after = aggregate(header("WS-21", UPDATED_AT.plusMinutes(1)),
                Collections.emptyList(), Collections.emptyList(), Collections.emptyList(), Collections.emptyList());
        stubAggregateRows(before, after);
        WorkStandardRequestVO payload = request();
        payload.setExpectedUpdatedAt(UPDATED_AT);
        payload.setProcessRows(Collections.emptyList());
        payload.setFormulaRows(Collections.emptyList());
        payload.setSubMaterialRows(Collections.emptyList());
        payload.setSetProductRows(Collections.emptyList());

        WorkStandardAggregateVO saved = service.updateWorkStandard(
                TENANT_ID, ACTOR_ID, DOCUMENT_ID, payload);

        assertThat(saved.getProcessRows()).isEmpty();
        assertThat(saved.getFormulaRows()).isEmpty();
        assertThat(saved.getSubMaterialRows()).isEmpty();
        assertThat(saved.getSetProductRows()).isEmpty();
        verify(dao).deleteProcessRowsExceptIds(org.mockito.ArgumentMatchers.argThat(
                batch -> batch.getRows().isEmpty()));
        verify(dao).deleteFormulaRowsExceptIds(org.mockito.ArgumentMatchers.argThat(
                batch -> batch.getRows().isEmpty()));
        verify(dao).deleteSubMaterialRowsExceptIds(org.mockito.ArgumentMatchers.argThat(
                batch -> batch.getRows().isEmpty()));
        verify(dao).deleteSetProductRowsExceptIds(org.mockito.ArgumentMatchers.argThat(
                batch -> batch.getRows().isEmpty()));
        verify(dao, never()).insertProcessRows(any());
        verify(dao, never()).insertFormulaRows(any());
        verify(dao, never()).insertSubMaterialRows(any());
        verify(dao, never()).insertSetProductRows(any());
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

    private WorkStandardRequestVO request() {
        WorkStandardRequestVO request = new WorkStandardRequestVO();
        request.setMaterialId(3L);
        request.setMaterialTypeCode("MATERIAL");
        request.setChangeType("NEW");
        request.setManagementNo("WS-21");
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

    private WorkStandardHeaderVO header(String managementNo, LocalDateTime updatedAt) {
        WorkStandardHeaderVO header = new WorkStandardHeaderVO();
        header.setWorkStandardId(DOCUMENT_ID);
        header.setTenantId(TENANT_ID);
        header.setMaterialId(3L);
        header.setRevision((short) 1);
        header.setItemKind("single");
        header.setChangeTypeCode("NEW");
        header.setManagementNo(managementNo);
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
