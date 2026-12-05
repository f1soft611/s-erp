package egovframework.let.pr.processdefect.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;

import egovframework.let.pr.processdefect.domain.model.DefectItemChangesVO;
import egovframework.let.pr.processdefect.domain.model.DefectItemVO;
import egovframework.let.pr.processdefect.domain.model.ProcessDefectLinkChangesVO;
import egovframework.let.pr.processdefect.domain.model.ProcessDefectLinkVO;
import egovframework.let.pr.processdefect.domain.repository.ProcessDefectDAO;

class ProcessDefectServiceImplTest {
    private final ProcessDefectDAO dao = mock(ProcessDefectDAO.class);
    private final ProcessDefectServiceImpl service = new ProcessDefectServiceImpl(dao);

    @Test
    void rejectsMissingTenantBeforeTouchingDao() {
        assertThatThrownBy(() -> service.listDefectItems(null)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.listProcesses(null)).isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(dao);
    }

    @Test
    void rejectsMissingProcessBeforeTouchingDao() {
        assertThatThrownBy(() -> service.listProcessDefectItems(1L, null)).isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(dao);
    }

    @Test
    void listsDefectItemsAndProcessesThroughDao() {
        when(dao.listDefectItems(1L)).thenReturn(Collections.emptyList());
        assertThat(service.listDefectItems(1L)).isEmpty();
        when(dao.listProcesses(1L)).thenReturn(Collections.emptyList());
        assertThat(service.listProcesses(1L)).isEmpty();
        when(dao.listUnits(1L)).thenReturn(Collections.emptyList());
        assertThat(service.listUnits(1L)).isEmpty();
    }

    private DefectItemVO item(String id, String name, String unitCode, String useAt) {
        DefectItemVO row = new DefectItemVO();
        row.setId(id);
        row.setName(name);
        row.setUnitCode(unitCode);
        row.setUseAt(useAt);
        return row;
    }

    @Test
    void savesDeletesThenUpdatesThenInsertsInOrder() {
        when(dao.existsUnitCode(anyMap())).thenReturn(true);
        when(dao.deleteDefectItem(anyMap())).thenReturn(1);
        when(dao.updateDefectItem(anyMap())).thenReturn(1);
        when(dao.insertDefectItem(anyMap())).thenReturn(99L);
        when(dao.listDefectItems(1L)).thenReturn(Collections.emptyList());

        DefectItemChangesVO changes = new DefectItemChangesVO();
        changes.setDeletedRows(Collections.singletonList(item("d:30", "삭제항목", "EA", "Y")));
        changes.setUpdatedRows(Collections.singletonList(item("d:20", "수정항목", "EA", "Y")));
        changes.setInsertedRows(Collections.singletonList(item("d:new-1", "신규항목", "EA", "Y")));

        service.saveDefectItems(1L, 7L, changes);

        InOrder order = inOrder(dao);
        order.verify(dao).deleteDefectItem(anyMap());
        order.verify(dao).updateDefectItem(anyMap());
        order.verify(dao).insertDefectItem(anyMap());
        order.verify(dao).listDefectItems(1L);
    }

    @Test
    void rejectsNameTooLong() {
        DefectItemChangesVO changes = new DefectItemChangesVO();
        String longName = String.join("", Collections.nCopies(101, "a"));
        changes.setInsertedRows(Collections.singletonList(item("d:new-1", longName, "EA", "Y")));

        assertThatThrownBy(() -> service.saveDefectItems(1L, 7L, changes))
                .isInstanceOf(IllegalArgumentException.class).hasMessage("이름은 1~100자로 입력해 주세요.");
    }

    @Test
    void rejectsInvalidUnitCode() {
        when(dao.existsUnitCode(anyMap())).thenReturn(false);
        DefectItemChangesVO changes = new DefectItemChangesVO();
        changes.setInsertedRows(Collections.singletonList(item("d:new-1", "항목", "XX", "Y")));

        assertThatThrownBy(() -> service.saveDefectItems(1L, 7L, changes))
                .isInstanceOf(IllegalArgumentException.class).hasMessage("단위를 확인해 주세요.");
    }

    @Test
    void rejectsDeleteWhenLinkedToProcess() {
        when(dao.deleteDefectItem(anyMap())).thenReturn(0);
        DefectItemChangesVO changes = new DefectItemChangesVO();
        changes.setDeletedRows(Collections.singletonList(item("d:30", "항목", "EA", "Y")));

        assertThatThrownBy(() -> service.saveDefectItems(1L, 7L, changes))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("연결된 공정이 있는 불량항목은 삭제할 수 없습니다.");
    }

    @Test
    void savesProcessDefectLinksDeletesThenInserts() {
        when(dao.deleteProcessDefectItem(anyMap())).thenReturn(1);
        when(dao.insertProcessDefectItem(anyMap())).thenReturn(5L);
        when(dao.listProcessDefectItems(anyMap())).thenReturn(Collections.emptyList());

        ProcessDefectLinkChangesVO changes = new ProcessDefectLinkChangesVO();
        changes.setDeletedMapIds(Collections.singletonList(10L));
        changes.setAddedDefectItemIds(Arrays.asList(1L, 2L));

        List<ProcessDefectLinkVO> result = service.saveProcessDefectItems(1L, 7L, 2L, changes);
        assertThat(result).isEmpty();

        InOrder order = inOrder(dao);
        order.verify(dao).deleteProcessDefectItem(anyMap());
        order.verify(dao, times(2)).insertProcessDefectItem(anyMap());
        order.verify(dao).listProcessDefectItems(anyMap());

        ArgumentCaptor<Map> deleteParams = ArgumentCaptor.forClass(Map.class);
        verify(dao).deleteProcessDefectItem(deleteParams.capture());
        assertThat(deleteParams.getValue()).containsEntry("mapId", 10L).containsEntry("processId", 2L).containsEntry("tenantId", 1L);
    }

    @Test
    void rejectsDuplicateDefectItemIdWithinSameAddBatch() {
        ProcessDefectLinkChangesVO changes = new ProcessDefectLinkChangesVO();
        changes.setAddedDefectItemIds(Arrays.asList(1L, 1L));

        assertThatThrownBy(() -> service.saveProcessDefectItems(1L, 7L, 2L, changes))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void rejectsWhenLinkInsertFindsAlreadyLinkedOrInactiveItem() {
        when(dao.insertProcessDefectItem(anyMap())).thenReturn(null);
        ProcessDefectLinkChangesVO changes = new ProcessDefectLinkChangesVO();
        changes.setAddedDefectItemIds(Collections.singletonList(1L));

        assertThatThrownBy(() -> service.saveProcessDefectItems(1L, 7L, 2L, changes))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("이미 연결되었거나 사용할 수 없는 불량항목입니다.");
    }

    @Test
    void rejectsWhenLinkDeleteAffectsNoRow() {
        when(dao.deleteProcessDefectItem(anyMap())).thenReturn(0);
        ProcessDefectLinkChangesVO changes = new ProcessDefectLinkChangesVO();
        changes.setDeletedMapIds(Collections.singletonList(10L));

        assertThatThrownBy(() -> service.saveProcessDefectItems(1L, 7L, 2L, changes))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
