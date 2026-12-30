package egovframework.let.groupware.community.works.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.works.domain.model.WorksAppSaveRequestVO;
import egovframework.let.groupware.community.works.domain.model.WorksAppVO;
import egovframework.let.groupware.community.works.domain.model.WorksColumnVO;
import egovframework.let.groupware.community.works.domain.model.WorksOptionVO;
import egovframework.let.groupware.community.works.domain.repository.WorksDAO;
import egovframework.let.groupware.community.works.service.WorksAccessService;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceGroupVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceMemberVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;

class WorksAppServiceImplTest {

    private final WorksDAO dao = mock(WorksDAO.class);
    private final WorkspaceDAO workspaceDAO = mock(WorkspaceDAO.class);
    private final WorkspaceAccessService menuAccess = mock(WorkspaceAccessService.class);
    private final WorksAccessService access = mock(WorksAccessService.class);
    private final WorksAppServiceImpl service = new WorksAppServiceImpl(dao, workspaceDAO, menuAccess, access);
    private final LoginVO user = new LoginVO();
    private final WorkspaceUserVO me = new WorkspaceUserVO();

    @BeforeEach
    void setUp() throws Exception {
        user.setTenantId(1L);
        user.setId("login1");
        user.setName("사용자");
        me.setUserId(7L);
        when(menuAccess.requireMenuPermission(user)).thenReturn(new MenuPermissionVO(true, true, true, true));
        when(menuAccess.requireUser(user)).thenReturn(me);
        when(access.requireAppLevel(any(), any(), anyLong(), anyInt(), anyString())).thenReturn(3);
        when(workspaceDAO.selectExistingUserIds(anyMap())).thenReturn(Collections.singletonList(7L));
        when(dao.insertApp(anyMap())).thenReturn(10L);
        when(dao.insertGroup(anyMap())).thenReturn(20L);
        when(dao.insertColumn(anyMap())).thenReturn(31L, 32L);
        when(dao.updateApp(anyMap())).thenReturn(1);
        WorksAppVO app = new WorksAppVO();
        app.setAppId(10L);
        when(dao.selectAppById(anyMap())).thenReturn(app);
    }

    private static WorksColumnVO column(Long id, String name, String type, String... options) {
        WorksColumnVO column = new WorksColumnVO();
        column.setColumnId(id);
        column.setName(name);
        column.setType(type);
        for (String option : options) {
            column.getOptions().add(new WorksOptionVO(option, option));
        }
        return column;
    }

    private static WorksAppSaveRequestVO request(Long memberId, WorksColumnVO... columns) {
        WorkspaceMemberVO member = new WorkspaceMemberVO();
        member.setType("USER");
        member.setId(memberId);
        WorkspaceGroupVO group = new WorkspaceGroupVO();
        group.setName("관리자");
        group.setLevel("admin");
        group.setMembers(new ArrayList<>(Arrays.asList(member)));
        WorksAppSaveRequestVO request = new WorksAppSaveRequestVO();
        request.setName(" 정비대장 ");
        request.setColumns(new ArrayList<>(Arrays.asList(columns)));
        request.setGroups(new ArrayList<>(Arrays.asList(group)));
        return request;
    }

    private void existing(WorksColumnVO... columns) throws Exception {
        for (WorksColumnVO column : columns) {
            if (!column.getOptions().isEmpty()) {
                column.setOptionsJson("[{\"id\":\"a\",\"name\":\"a\"},{\"id\":\"b\",\"name\":\"b\"}]");
            }
        }
        when(dao.selectColumns(anyMap())).thenReturn(Arrays.asList(columns));
    }

    private ResponseStatusException fails(org.junit.jupiter.api.function.Executable action) {
        return assertThrows(ResponseStatusException.class, action);
    }

    @Test
    void createWithoutMenuCreateIs403() throws Exception {
        when(menuAccess.requireMenuPermission(user)).thenReturn(new MenuPermissionVO(true, false, false, false));
        assertThat(fails(() -> service.createApp(user, request(7L, column(null, "내용", "TEXT")))).getStatus())
                .isEqualTo(HttpStatus.FORBIDDEN);
        verify(dao, never()).insertApp(anyMap());
    }

    @Test
    void createSavesColumnsAndResolvesAutoFromIndex() throws Exception {
        WorksColumnVO department = column(null, "부서", "DEPARTMENT");
        department.setAutoFromIndex(0);
        service.createApp(user, request(7L, column(null, "담당자", "USER"), department));
        verify(dao).updateColumnAutoFrom(argThat(p -> Long.valueOf(32L).equals(p.get("columnId"))
                && Long.valueOf(31L).equals(p.get("autoFromColumnId"))));
    }

    @Test
    void savesTheBulkEditSetting() throws Exception {
        WorksColumnVO status = column(null, "상태", "TEXT");
        status.setBulkEdit(true);
        service.createApp(user, request(7L, status, column(null, "내용", "TEXT")));
        verify(dao).insertColumn(argThat(p -> "상태".equals(p.get("name")) && "Y".equals(p.get("bulkEditYn"))));
        verify(dao).insertColumn(argThat(p -> "내용".equals(p.get("name")) && "N".equals(p.get("bulkEditYn"))));
    }

    @Test
    void writerAndCreatedTimeAreReservedNames() {
        for (String name : new String[] { "작성자", "작성일시" }) {
            assertThat(fails(() -> service.createApp(user, request(7L, column(null, name, "TEXT")))).getStatus())
                    .as(name).isEqualTo(HttpStatus.BAD_REQUEST);
        }
    }

    @Test
    void notifySettingNeedsAUserColumn() throws Exception {
        WorksColumnVO status = column(null, "상태", "SELECT", "a");
        WorksAppSaveRequestVO ok = request(7L, column(null, "담당자", "USER"), status);
        ok.setNotify(true);
        ok.setAssigneeColumnIndex(0);
        service.createApp(user, ok);
        verify(dao).updateAppNotify(argThat(p -> "Y".equals(p.get("notifyYn"))
                && Long.valueOf(31L).equals(p.get("assigneeColumnId"))));
        for (Integer assignee : new Integer[] { null, 1, 5 }) {
            WorksAppSaveRequestVO bad = request(7L, column(null, "담당자", "USER"), column(null, "내용", "TEXT"));
            bad.setNotify(true);
            bad.setAssigneeColumnIndex(assignee);
            assertThat(fails(() -> service.createApp(user, bad)).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        }
    }

    @Test
    void autoFromMustPointToUserColumn() {
        WorksColumnVO department = column(null, "부서", "DEPARTMENT");
        department.setAutoFromIndex(0);
        assertThat(fails(() -> service.createApp(user, request(7L, column(null, "내용", "TEXT"), department)))
                .getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void otherTenantMemberIsRejected400() {
        assertThat(fails(() -> service.createApp(user, request(99L, column(null, "내용", "TEXT")))).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void readerCannotSaveSettings403() throws Exception {
        when(access.requireAppLevel(any(), any(), anyLong(), anyInt(), anyString()))
                .thenThrow(new ResponseStatusException(HttpStatus.FORBIDDEN));
        assertThat(fails(() -> service.updateApp(user, 10L, request(7L, column(null, "내용", "TEXT")))).getStatus())
                .isEqualTo(HttpStatus.FORBIDDEN);
        verify(dao, never()).updateApp(anyMap());
    }

    @Test
    void staleUpdatedAtIs409() throws Exception {
        when(dao.updateApp(anyMap())).thenReturn(0);
        assertThat(fails(() -> service.updateApp(user, 10L, request(7L, column(null, "내용", "TEXT")))).getStatus())
                .isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    void typeChangeWithValuesIsRejected() throws Exception {
        existing(column(5L, "금액", "TEXT"));
        when(dao.countRowsWithValue(anyMap())).thenReturn(1);
        ResponseStatusException error = fails(() -> service.updateApp(user, 10L, request(7L, column(5L, "금액", "NUMBER"))));
        assertThat(error.getReason()).isEqualTo("값이 있는 컬럼은 종류를 바꿀 수 없습니다.");
    }

    @Test
    void removingUsedOptionIsRejected() throws Exception {
        existing(column(5L, "구분", "SELECT", "a", "b"));
        when(dao.countRowsWithOption(anyMap())).thenReturn(1);
        ResponseStatusException error = fails(
                () -> service.updateApp(user, 10L, request(7L, column(5L, "구분", "SELECT", "a"))));
        assertThat(error.getReason()).isEqualTo("사용 중인 선택 항목은 삭제할 수 없습니다.");
    }

    @Test
    void removedColumnIsSoftDeleted() throws Exception {
        existing(column(5L, "내용", "TEXT"), column(6L, "비고", "TEXT"));
        service.updateApp(user, 10L, request(7L, column(5L, "내용", "TEXT")));
        verify(dao).softDeleteColumn(argThat(p -> Long.valueOf(6L).equals(p.get("columnId"))));
    }

    @Test
    void selectWithoutOptionsAndDuplicateNamesAreRejected() {
        assertThat(fails(() -> service.createApp(user, request(7L, column(null, "구분", "SELECT")))).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(fails(() -> service.createApp(user,
                request(7L, column(null, "내용", "TEXT"), column(null, "내용", "TEXT")))).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }
}
