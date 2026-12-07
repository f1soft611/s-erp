package egovframework.let.pr.workplaceworker.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;

import egovframework.let.pr.workplaceworker.domain.model.WorkplaceWorkerAddVO;
import egovframework.let.pr.workplaceworker.domain.model.WorkplaceWorkerChangesVO;
import egovframework.let.pr.workplaceworker.domain.model.WorkplaceWorkerRowVO;
import egovframework.let.pr.workplaceworker.domain.model.WorkplaceWorkerUpdateVO;
import egovframework.let.pr.workplaceworker.domain.repository.WorkplaceWorkerDAO;

class WorkplaceWorkerServiceImplTest {
    private final WorkplaceWorkerDAO dao = mock(WorkplaceWorkerDAO.class);
    private final WorkplaceWorkerServiceImpl service = new WorkplaceWorkerServiceImpl(dao);

    @Test
    void rejectsMissingTenantBeforeTouchingDao() {
        assertThatThrownBy(() -> service.listWorkplaces(null)).isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(dao);
    }

    @Test
    void rejectsMissingGroupBeforeTouchingDao() {
        assertThatThrownBy(() -> service.listWorkers(1L, null)).isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(dao);
    }

    @Test
    void listsWorkplacesAndWorkersThroughDao() {
        when(dao.listWorkplaces(1L)).thenReturn(Collections.emptyList());
        assertThat(service.listWorkplaces(1L)).isEmpty();

        WorkplaceWorkerRowVO row = new WorkplaceWorkerRowVO();
        row.setMapId(5L);
        when(dao.listWorkers(anyMap())).thenReturn(Collections.singletonList(row));
        List<WorkplaceWorkerRowVO> result = service.listWorkers(1L, 2L);
        assertThat(result).containsExactly(row);
    }

    @Test
    void savesDeletesThenUpdatesThenInsertsInOrder() {
        when(dao.deleteWorker(anyMap())).thenReturn(1);
        when(dao.updateWorker(anyMap())).thenReturn(1);
        when(dao.insertWorker(anyMap())).thenReturn(99L);
        when(dao.listWorkers(anyMap())).thenReturn(Collections.emptyList());

        WorkplaceWorkerChangesVO changes = new WorkplaceWorkerChangesVO();
        WorkplaceWorkerAddVO added = new WorkplaceWorkerAddVO();
        added.setUserId(10L);
        added.setTeamLeader(true);
        changes.setAdded(Collections.singletonList(added));
        WorkplaceWorkerUpdateVO updated = new WorkplaceWorkerUpdateVO();
        updated.setMapId(20L);
        updated.setTeamLeader(true);
        changes.setUpdated(Collections.singletonList(updated));
        changes.setDeletedMapIds(Collections.singletonList(30L));

        service.saveWorkers(1L, 2L, 7L, changes);

        InOrder order = inOrder(dao);
        order.verify(dao).deleteWorker(anyMap());
        order.verify(dao).updateWorker(anyMap());
        order.verify(dao).insertWorker(anyMap());
        order.verify(dao).listWorkers(anyMap());

        ArgumentCaptor<Map> insertParams = ArgumentCaptor.forClass(Map.class);
        verify(dao).insertWorker(insertParams.capture());
        assertThat(insertParams.getValue()).containsEntry("userId", 10L).containsEntry("createdBy", 7L)
                .containsEntry("tenantId", 1L).containsEntry("groupId", 2L).containsEntry("teamLeader", true);

        ArgumentCaptor<Map> updateParams = ArgumentCaptor.forClass(Map.class);
        verify(dao).updateWorker(updateParams.capture());
        assertThat(updateParams.getValue()).containsEntry("mapId", 20L).containsEntry("teamLeader", true)
                .containsEntry("updatedBy", 7L);
    }

    @Test
    void rejectsDuplicateUserIdWithinTheSameAddBatch() {
        WorkplaceWorkerChangesVO changes = new WorkplaceWorkerChangesVO();
        WorkplaceWorkerAddVO first = new WorkplaceWorkerAddVO();
        first.setUserId(10L);
        WorkplaceWorkerAddVO second = new WorkplaceWorkerAddVO();
        second.setUserId(10L);
        changes.setAdded(java.util.Arrays.asList(first, second));

        assertThatThrownBy(() -> service.saveWorkers(1L, 2L, 7L, changes))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void rejectsWhenInsertFindsAnAlreadyRegisteredWorker() {
        when(dao.insertWorker(anyMap())).thenReturn(null);
        WorkplaceWorkerChangesVO changes = new WorkplaceWorkerChangesVO();
        WorkplaceWorkerAddVO added = new WorkplaceWorkerAddVO();
        added.setUserId(10L);
        changes.setAdded(Collections.singletonList(added));

        assertThatThrownBy(() -> service.saveWorkers(1L, 2L, 7L, changes))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("이미 등록된 작업자입니다.");
    }

    @Test
    void rejectsWhenUpdateAffectsNoRow() {
        when(dao.updateWorker(anyMap())).thenReturn(0);
        WorkplaceWorkerChangesVO changes = new WorkplaceWorkerChangesVO();
        WorkplaceWorkerUpdateVO updated = new WorkplaceWorkerUpdateVO();
        updated.setMapId(20L);
        changes.setUpdated(Collections.singletonList(updated));

        assertThatThrownBy(() -> service.saveWorkers(1L, 2L, 7L, changes))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void rejectsWhenDeleteAffectsNoRow() {
        when(dao.deleteWorker(anyMap())).thenReturn(0);
        WorkplaceWorkerChangesVO changes = new WorkplaceWorkerChangesVO();
        changes.setDeletedMapIds(Collections.singletonList(30L));

        assertThatThrownBy(() -> service.saveWorkers(1L, 2L, 7L, changes))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
