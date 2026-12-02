package egovframework.let.co.master.material.service.impl;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Collections;

import org.egovframe.rte.fdl.idgnr.EgovIdGnrService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DuplicateKeyException;

import egovframework.let.co.master.classification.domain.repository.ClassificationDAO;
import egovframework.let.co.master.classification.service.ClassificationSelectionValidator;
import egovframework.let.co.master.material.domain.model.MaterialInfoBatchChangeSetVO;
import egovframework.let.co.master.material.domain.model.MaterialInfoBatchSaveRequestVO;
import egovframework.let.co.master.material.domain.model.MaterialInfoChangeVO;
import egovframework.let.co.master.material.domain.model.MaterialInfoVO;
import egovframework.let.co.master.material.domain.repository.MaterialInfoDAO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.policies.service.SystemPolicyService;

/** 품목 등록·수정(일괄 저장 포함)이 업무 변경 이력 공통 서비스를 올바른 인자로 호출하는지 확인한다. */
class MaterialInfoHistoryTest {
    private final MaterialInfoDAO dao = mock(MaterialInfoDAO.class);
    private final EgovIdGnrService generator = mock(EgovIdGnrService.class);
    private final ClassificationDAO classificationDao = mock(ClassificationDAO.class);
    private final SystemPolicyService policy = mock(SystemPolicyService.class);
    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private MaterialInfoServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        service = new MaterialInfoServiceImpl(dao, generator, new ClassificationSelectionValidator(classificationDao),
                policy, history);
        when(generator.getNextStringId()).thenReturn("000012");
        when(dao.selectMaterialIdByCode(anyMap())).thenReturn(null);
    }

    private static MaterialInfoChangeVO row(String id, String name) {
        MaterialInfoChangeVO row = new MaterialInfoChangeVO();
        row.setMaterialId(id);
        row.setMaterialName(name);
        row.setMaterialTypeCode("RAW");
        row.setMaterialCode("000012");
        return row;
    }

    private static MaterialInfoVO stored(Long id, String code, String name) {
        MaterialInfoVO vo = new MaterialInfoVO();
        vo.setMaterialId(id);
        vo.setMaterialCode(code);
        vo.setMaterialName(name);
        vo.setMaterialTypeCode("RAW");
        return vo;
    }

    @Test
    void recordsCreateWithTheSavedMaterialAndItsCode() throws Exception {
        MaterialInfoVO created = stored(12L, "000012", "Flour");
        when(dao.insertMaterial(anyMap())).thenReturn(12L);
        when(dao.selectMaterialById(anyMap())).thenReturn(created);

        service.createMaterial(9L, "101", row(null, "Flour"));

        verify(history).recordCreate(eq(ChangeDoc.MATERIAL), eq(9L), eq("101"), eq(12L), eq("000012"), eq(created));
    }

    @Test
    void recordsTheLoginCodeOfTheActingUserAsTheChanger() throws Exception {
        MaterialInfoVO created = stored(12L, "000012", "Flour");
        when(dao.insertMaterial(anyMap())).thenReturn(12L);
        when(dao.selectMaterialById(anyMap())).thenReturn(created);
        when(dao.selectLoginCodeByUserId(anyMap())).thenReturn("admin");

        service.createMaterial(9L, "101", row(null, "Flour"));

        verify(history).recordCreate(eq(ChangeDoc.MATERIAL), eq(9L), eq("admin"), eq(12L), eq("000012"), eq(created));
    }

    @Test
    void fallsBackToTheActorWhenTheLoginCodeCannotBeResolved() throws Exception {
        MaterialInfoVO before = stored(12L, "000012", "Flour");
        MaterialInfoVO after = stored(12L, "000012", "Flour 2");
        when(dao.selectMaterialById(anyMap())).thenReturn(before, after);
        when(dao.updateMaterial(anyMap())).thenReturn(1);
        when(dao.selectLoginCodeByUserId(anyMap())).thenThrow(new IllegalStateException("lookup failed"));

        service.updateMaterial(9L, "101", 12L, row("12", "Flour 2"));

        verify(history).recordUpdate(eq(ChangeDoc.MATERIAL), eq(9L), eq("101"), eq(12L), eq("000012"),
                eq(before), eq(after));
    }

    @Test
    void recordsUpdateWithTheMaterialReadBeforeTheWrite() throws Exception {
        MaterialInfoVO before = stored(12L, "000012", "Flour");
        MaterialInfoVO after = stored(12L, "000012", "Flour 2");
        when(dao.selectMaterialById(anyMap())).thenReturn(before, after);
        when(dao.updateMaterial(anyMap())).thenReturn(1);

        service.updateMaterial(9L, "101", 12L, row("12", "Flour 2"));

        verify(history).recordUpdate(eq(ChangeDoc.MATERIAL), eq(9L), eq("101"), eq(12L), eq("000012"),
                eq(before), eq(after));
    }

    @Test
    void doesNotRecordWhenTheWriteFails() throws Exception {
        when(dao.selectMaterialById(anyMap())).thenReturn(stored(12L, "000012", "Flour"));
        when(dao.updateMaterial(anyMap())).thenReturn(0);
        assertThatThrownBy(() -> service.updateMaterial(9L, "101", 12L, row("12", "Flour 2")))
                .isInstanceOf(RuntimeException.class);

        when(dao.insertMaterial(anyMap())).thenThrow(new DuplicateKeyException("dup"));
        assertThatThrownBy(() -> service.createMaterial(9L, "101", row(null, "Flour")))
                .isInstanceOf(RuntimeException.class);

        verifyNoInteractions(history);
    }

    @Test
    void batchSaveRecordsOneHistoryPerInsertedAndUpdatedRow() throws Exception {
        when(dao.insertMaterial(anyMap())).thenReturn(21L, 22L);
        MaterialInfoVO inserted = stored(21L, "000021", "A");
        MaterialInfoVO inserted2 = stored(22L, "000022", "B");
        MaterialInfoVO before = stored(12L, "000012", "Old");
        MaterialInfoVO after = stored(12L, "000012", "New");
        when(dao.selectMaterialById(anyMap())).thenReturn(inserted, inserted2, before, after);
        when(dao.updateMaterial(anyMap())).thenReturn(1);

        MaterialInfoBatchChangeSetVO set = new MaterialInfoBatchChangeSetVO();
        set.setInsertedRows(java.util.Arrays.asList(row("new-1", "A"), row("new-2", "B")));
        set.setUpdatedRows(Collections.singletonList(row("12", "New")));
        set.setDeletedRows(Collections.<MaterialInfoChangeVO>emptyList());
        MaterialInfoBatchSaveRequestVO payload = new MaterialInfoBatchSaveRequestVO();
        payload.setMaterials(set);

        new MaterialInfoBatchServiceImpl(service).saveBatch(9L, "101", payload);

        verify(history).recordCreate(eq(ChangeDoc.MATERIAL), eq(9L), eq("101"), eq(21L), eq("000021"), eq(inserted));
        verify(history).recordCreate(eq(ChangeDoc.MATERIAL), eq(9L), eq("101"), eq(22L), eq("000022"), eq(inserted2));
        verify(history).recordUpdate(eq(ChangeDoc.MATERIAL), eq(9L), eq("101"), eq(12L), eq("000012"),
                eq(before), eq(after));
        verify(history, never()).recordDelete(any(), any(), any(), any(), any(), any());
    }
}
