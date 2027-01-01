package egovframework.let.groupware.community.workspace.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceColumnVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceGroupVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceMemberVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceRoomSaveRequestVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceRoomVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;

class WorkspaceRoomServiceImplTest {

    private final WorkspaceDAO dao = mock(WorkspaceDAO.class);
    private final WorkspaceAccessService access = mock(WorkspaceAccessService.class);
    private final WorkspaceRoomServiceImpl service = new WorkspaceRoomServiceImpl(dao, access);
    private final LoginVO user = new LoginVO();
    private final WorkspaceUserVO me = new WorkspaceUserVO();

    @BeforeEach
    void setUp() throws Exception {
        user.setTenantId(1L);
        user.setId("login1");
        user.setName("사용자");
        me.setUserId(7L);
        me.setDepartmentId(3L);
        when(access.requireMenuPermission(user)).thenReturn(new MenuPermissionVO(true, true, true, true));
        when(access.requireUser(user)).thenReturn(me);
        when(access.requireRoomLevel(any(), any(), anyLong(), anyInt(), anyString())).thenReturn(3);
        when(access.levelName(3)).thenReturn("admin");
        when(dao.insertRoom(anyMap())).thenReturn(10L);
        when(dao.insertGroup(anyMap())).thenReturn(20L);
        when(dao.insertColumn(anyMap())).thenReturn(30L);
        WorkspaceRoomVO room = new WorkspaceRoomVO();
        room.setRoomId(10L);
        when(dao.selectRoomById(anyMap())).thenReturn(room);
        when(dao.selectExistingUserIds(anyMap())).thenReturn(Collections.singletonList(7L));
        when(dao.updateRoom(anyMap())).thenReturn(1);
    }

    private WorkspaceGroupVO group(String level, WorkspaceMemberVO... members) {
        WorkspaceGroupVO group = new WorkspaceGroupVO();
        group.setName("그룹");
        group.setLevel(level);
        group.setMembers(new ArrayList<>(Arrays.asList(members)));
        return group;
    }

    private WorkspaceMemberVO member(String type, Long id) {
        WorkspaceMemberVO member = new WorkspaceMemberVO();
        member.setType(type);
        member.setId(id);
        return member;
    }

    private WorkspaceRoomSaveRequestVO request(WorkspaceGroupVO... groups) {
        WorkspaceRoomSaveRequestVO request = new WorkspaceRoomSaveRequestVO();
        request.setName(" 개발 ");
        request.setDefaultView("kanban");
        request.setColumns(new ArrayList<WorkspaceColumnVO>());
        request.setGroups(new ArrayList<>(Arrays.asList(groups)));
        return request;
    }

    private WorkspaceColumnVO column(Long id, String name, String color) {
        WorkspaceColumnVO column = new WorkspaceColumnVO();
        column.setColumnId(id);
        column.setName(name);
        column.setColor(color);
        return column;
    }

    private HttpStatus statusOf(org.junit.jupiter.api.function.Executable executable) {
        return assertThrows(ResponseStatusException.class, executable).getStatus();
    }

    @Test
    void savesTheRoomColorAndRejectsABadOne() throws Exception {
        WorkspaceRoomSaveRequestVO bad = request(group("admin", member("USER", 7L)));
        bad.setColor("red");
        assertThat(assertThrows(ResponseStatusException.class, () -> service.createRoom(user, bad)).getReason())
                .isEqualTo("방 색상 형식이 올바르지 않습니다.");

        WorkspaceRoomSaveRequestVO good = request(group("admin", member("USER", 7L)));
        good.setColor("#1e88e5");
        service.createRoom(user, good);
        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(dao).insertRoom(params.capture());
        assertThat(params.getValue()).containsEntry("color", "#1e88e5");
    }

    @Test
    void onlyARoomAdminDeletesTheRoom() throws Exception {
        service.deleteRoom(user, 10L);
        verify(access).requireRoomLevel(user, me, 10L, WorkspaceAccessService.LEVEL_ADMIN, "방 삭제 권한이 없습니다.");
        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(dao).softDeleteRoom(params.capture());
        assertThat(params.getValue()).containsEntry("tenantId", 1L).containsEntry("roomId", 10L);

        when(access.requireRoomLevel(any(), any(), anyLong(), anyInt(), anyString()))
                .thenThrow(new ResponseStatusException(HttpStatus.FORBIDDEN, "방 삭제 권한이 없습니다."));
        assertThat(statusOf(() -> service.deleteRoom(user, 11L))).isEqualTo(HttpStatus.FORBIDDEN);
        verify(dao).softDeleteRoom(anyMap());
    }

    @Test
    void createRejectsInvalidSettingsWithSpecMessages() throws Exception {
        WorkspaceRoomSaveRequestVO blank = request(group("admin", member("USER", 7L)));
        blank.setName("  ");
        assertThat(assertThrows(ResponseStatusException.class, () -> service.createRoom(user, blank)).getReason())
                .isEqualTo("방 이름을 입력하세요.");

        WorkspaceRoomSaveRequestVO badColor = request(group("admin", member("USER", 7L)));
        badColor.getColumns().add(column(null, "할 일", "red"));
        assertThat(assertThrows(ResponseStatusException.class, () -> service.createRoom(user, badColor)).getReason())
                .isEqualTo("컬럼 색상 형식이 올바르지 않습니다.");

        WorkspaceRoomSaveRequestVO noAdmin = request(group("write", member("USER", 7L)));
        assertThat(assertThrows(ResponseStatusException.class, () -> service.createRoom(user, noAdmin)).getReason())
                .isEqualTo("방 설정 권한 그룹은 최소 1개 필요합니다.");

        WorkspaceRoomSaveRequestVO emptyAdmin = request(group("admin"));
        assertThat(assertThrows(ResponseStatusException.class, () -> service.createRoom(user, emptyAdmin)).getReason())
                .isEqualTo("방 설정 권한 그룹에는 구성원이 1명 이상 필요합니다.");

        WorkspaceRoomSaveRequestVO notMe = request(group("admin", member("USER", 8L)));
        assertThat(assertThrows(ResponseStatusException.class, () -> service.createRoom(user, notMe)).getReason())
                .isEqualTo("본인의 방 설정 권한을 제거할 수 없습니다.");

        verify(dao, never()).insertRoom(anyMap());
    }

    @Test
    void createNeedsMenuCreatePermission() throws Exception {
        when(access.requireMenuPermission(user)).thenReturn(new MenuPermissionVO(true, false, true, true));
        assertThat(statusOf(() -> service.createRoom(user, request(group("admin", member("USER", 7L))))))
                .isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void departmentMemberOfSelfCountsAsAdminAndMembersMustBelongToTenant() throws Exception {
        when(dao.selectExistingDepartmentIds(anyMap())).thenReturn(Collections.singletonList(3L));
        service.createRoom(user, request(group("admin", member("DEPARTMENT", 3L))));
        verify(dao).insertMember(anyMap());

        when(dao.selectExistingUserIds(anyMap())).thenReturn(Collections.<Long>emptyList());
        WorkspaceRoomSaveRequestVO foreign = request(group("admin", member("USER", 7L), member("USER", 99L)));
        assertThat(assertThrows(ResponseStatusException.class, () -> service.createRoom(user, foreign)).getReason())
                .isEqualTo("구성원을 확인해 주세요.");
    }

    @Test
    void roomWithoutColumnsIsSavedAsFeedView() throws Exception {
        service.createRoom(user, request(group("admin", member("USER", 7L))));
        ArgumentCaptor<Map<String, Object>> captor = mapCaptor();
        verify(dao).insertRoom(captor.capture());
        assertThat(captor.getValue()).containsEntry("defaultView", "feed").containsEntry("name", "개발");
    }

    @Test
    void firstColumnsMovePlacelessPostsAndKeepOrder() throws Exception {
        when(dao.selectColumns(anyMap())).thenReturn(Collections.<WorkspaceColumnVO>emptyList());
        WorkspaceRoomSaveRequestVO request = request(group("admin", member("USER", 7L)));
        request.getColumns().add(column(null, "할 일", "#aabbcc"));
        request.getColumns().add(column(null, "완료", null));
        service.updateRoom(user, 10L, request);
        verify(dao).assignUnplacedPostsToColumn(anyMap());
        verify(dao, org.mockito.Mockito.times(2)).insertColumn(anyMap());
    }

    @Test
    void removingColumnWithPostsIsRejectedAndEmptyOneIsSoftDeleted() throws Exception {
        WorkspaceColumnVO existing = column(31L, "A", null);
        when(dao.selectColumns(anyMap())).thenReturn(Collections.singletonList(existing));
        when(dao.countPostsInColumn(anyMap())).thenReturn(2);
        WorkspaceRoomSaveRequestVO request = request(group("admin", member("USER", 7L)));
        assertThat(statusOf(() -> service.updateRoom(user, 10L, request))).isEqualTo(HttpStatus.CONFLICT);

        when(dao.countPostsInColumn(anyMap())).thenReturn(0);
        service.updateRoom(user, 10L, request);
        verify(dao).softDeleteColumn(anyMap());
    }

    @Test
    void unknownColumnIdIsRejected() throws Exception {
        when(dao.selectColumns(anyMap())).thenReturn(Collections.<WorkspaceColumnVO>emptyList());
        WorkspaceRoomSaveRequestVO request = request(group("admin", member("USER", 7L)));
        request.getColumns().add(column(999L, "남의 컬럼", null));
        assertThat(statusOf(() -> service.updateRoom(user, 10L, request))).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void staleUpdatedAtReturnsConflict() throws Exception {
        when(dao.updateRoom(anyMap())).thenReturn(0);
        WorkspaceRoomSaveRequestVO request = request(group("admin", member("USER", 7L)));
        request.setUpdatedAt("2026-11-30T00:00:00.000000");
        ResponseStatusException e = assertThrows(ResponseStatusException.class, () -> service.updateRoom(user, 10L, request));
        assertThat(e.getStatus()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(e.getReason()).isEqualTo("다른 사용자가 방 설정을 먼저 저장했습니다. 다시 열어 주세요.");
        verify(dao, never()).deleteGroupsByRoom(anyMap());
    }

    @Test
    void updateRequiresAdminRoomLevelOnly() throws Exception {
        when(access.requireRoomLevel(any(), any(), anyLong(), anyInt(), anyString()))
                .thenThrow(new ResponseStatusException(HttpStatus.FORBIDDEN, "방 설정 권한이 없습니다."));
        assertThat(statusOf(() -> service.updateRoom(user, 10L, request(group("admin", member("USER", 7L))))))
                .isEqualTo(HttpStatus.FORBIDDEN);
        verify(dao, never()).updateRoom(anyMap());
    }

    @Test
    void listRoomsAttachesMyLevelColumnsAndNamedMembers() throws Exception {
        WorkspaceRoomVO room = new WorkspaceRoomVO();
        room.setRoomId(10L);
        when(dao.selectAccessibleRooms(anyMap())).thenReturn(Collections.singletonList(room));
        WorkspaceGroupVO group = new WorkspaceGroupVO();
        group.setGroupId(20L);
        when(dao.selectGroups(anyMap())).thenReturn(new ArrayList<>(Collections.singletonList(group)));
        Map<String, Object> row = new java.util.HashMap<>();
        row.put("groupId", 20L);
        row.put("type", "USER");
        row.put("id", 7L);
        row.put("name", null);
        when(dao.selectMembers(anyMap())).thenReturn(Collections.singletonList(row));

        List<WorkspaceRoomVO> rooms = service.listRooms(user);
        assertThat(rooms).hasSize(1);
        assertThat(rooms.get(0).getMyLevel()).isEqualTo("admin");
        assertThat(rooms.get(0).getGroups().get(0).getMembers().get(0).getName()).isEqualTo("(알 수 없음)");
    }

    @SuppressWarnings("unchecked")
    private ArgumentCaptor<Map<String, Object>> mapCaptor() {
        return ArgumentCaptor.forClass((Class<Map<String, Object>>) (Class<?>) Map.class);
    }
}
