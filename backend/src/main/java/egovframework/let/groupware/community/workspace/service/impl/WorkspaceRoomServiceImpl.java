package egovframework.let.groupware.community.workspace.service.impl;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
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
import egovframework.let.groupware.community.workspace.service.WorkspaceRoomService;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;

@Service("workspaceRoomService")
public class WorkspaceRoomServiceImpl implements WorkspaceRoomService {

    private static final Pattern COLOR = Pattern.compile("^#[0-9a-fA-F]{6}$");
    private static final Set<String> VIEWS = new HashSet<>(Arrays.asList("kanban", "feed", "list", "file", "grid", "gantt"));
    private static final Set<String> LEVELS = new HashSet<>(Arrays.asList("read", "write", "admin"));
    private static final String USER = "USER";
    private static final String DEPARTMENT = "DEPARTMENT";

    private final WorkspaceDAO workspaceDAO;
    private final WorkspaceAccessService accessService;
    private final WorkspaceFieldSupport fieldSupport;

    public WorkspaceRoomServiceImpl(WorkspaceDAO workspaceDAO, WorkspaceAccessService accessService) {
        this(workspaceDAO, accessService, new WorkspaceFieldSupport(workspaceDAO, null));
    }

    @org.springframework.beans.factory.annotation.Autowired
    public WorkspaceRoomServiceImpl(WorkspaceDAO workspaceDAO, WorkspaceAccessService accessService,
            WorkspaceFieldSupport fieldSupport) {
        this.fieldSupport = fieldSupport;
        this.workspaceDAO = workspaceDAO;
        this.accessService = accessService;
    }

    @Override
    public List<WorkspaceRoomVO> listRooms(LoginVO user) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        List<WorkspaceRoomVO> rooms = workspaceDAO.selectAccessibleRooms(userParams(user, me));
        List<WorkspaceRoomVO> result = new ArrayList<>();
        if (rooms == null) {
            return result;
        }
        for (WorkspaceRoomVO room : rooms) {
            int rank = accessService.requireRoomLevel(user, me, room.getRoomId(), WorkspaceAccessService.LEVEL_READ, "");
            result.add(fill(user, room, rank));
        }
        return result;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public WorkspaceRoomVO createRoom(LoginVO user, WorkspaceRoomSaveRequestVO request) throws Exception {
        MenuPermissionVO menu = accessService.requireMenuPermission(user);
        if (!menu.isCreate()) {
            throw forbidden("저장 권한이 없습니다.");
        }
        WorkspaceUserVO me = accessService.requireUser(user);
        validate(user, me, request);

        Map<String, Object> params = actorParams(user, me);
        params.put("name", request.getName().trim());
        params.put("defaultView", resolveView(request));
        params.put("color", colorOf(request));
        Long roomId = workspaceDAO.insertRoom(params);
        saveColumns(user, me, roomId, request.getColumns(), new HashSet<Long>());
        saveGroups(user, me, roomId, request.getGroups());
        fieldSupport.save(actorParams(user, me), roomId, request);
        // 새 방은 알림이 꺼진 채 만들어지므로, 켜는 경우만 이어서 저장한다.
        if (Boolean.TRUE.equals(request.getNotify())) {
            Map<String, Object> notify = actorParams(user, me);
            notify.put("roomId", roomId);
            notify.put("name", request.getName().trim());
            notify.put("defaultView", resolveView(request));
            notify.put("color", colorOf(request));
            notify.put("notifyYn", "Y");
            workspaceDAO.updateRoom(notify);
        }
        return reload(user, me, roomId);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public WorkspaceRoomVO updateRoom(LoginVO user, Long roomId, WorkspaceRoomSaveRequestVO request) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        accessService.requireRoomLevel(user, me, roomId, WorkspaceAccessService.LEVEL_ADMIN, "방 설정 권한이 없습니다.");
        validate(user, me, request);

        Map<String, Object> roomParams = actorParams(user, me);
        roomParams.put("roomId", roomId);
        roomParams.put("name", request.getName().trim());
        roomParams.put("defaultView", resolveView(request));
        roomParams.put("color", colorOf(request));
        roomParams.put("notifyYn", request.getNotify() == null ? null : request.getNotify() ? "Y" : "N");
        roomParams.put("expectedUpdatedAt", StringUtils.hasText(request.getUpdatedAt()) ? request.getUpdatedAt() : null);
        if (workspaceDAO.updateRoom(roomParams) == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "다른 사용자가 방 설정을 먼저 저장했습니다. 다시 열어 주세요.");
        }

        Map<String, Object> lookup = new HashMap<>();
        lookup.put("tenantId", user.getTenantId());
        lookup.put("roomId", roomId);
        List<WorkspaceColumnVO> existing = workspaceDAO.selectColumns(lookup);
        Set<Long> existingIds = new LinkedHashSet<>();
        if (existing != null) {
            for (WorkspaceColumnVO column : existing) {
                existingIds.add(column.getColumnId());
            }
        }
        saveColumns(user, me, roomId, request.getColumns(), existingIds);
        saveGroups(user, me, roomId, request.getGroups());
        fieldSupport.save(actorParams(user, me), roomId, request);
        return reload(user, me, roomId);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void deleteRoom(LoginVO user, Long roomId) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        accessService.requireRoomLevel(user, me, roomId, WorkspaceAccessService.LEVEL_ADMIN, "방 삭제 권한이 없습니다.");
        Map<String, Object> params = actorParams(user, me);
        params.put("roomId", roomId);
        workspaceDAO.softDeleteRoom(params);
    }

    private String colorOf(WorkspaceRoomSaveRequestVO request) {
        return StringUtils.hasText(request.getColor()) ? request.getColor() : null;
    }

    private void validate(LoginVO user, WorkspaceUserVO me, WorkspaceRoomSaveRequestVO request) throws Exception {
        if (request == null || !StringUtils.hasText(request.getName())) {
            throw badRequest("방 이름을 입력하세요.");
        }
        if (request.getName().trim().length() > 100) {
            throw badRequest("방 이름은 100자 이하로 입력하세요.");
        }
        if (StringUtils.hasText(request.getDefaultView()) && !VIEWS.contains(request.getDefaultView())) {
            throw badRequest("기본 보기를 확인해 주세요.");
        }
        if (StringUtils.hasText(request.getColor()) && !COLOR.matcher(request.getColor()).matches()) {
            throw badRequest("방 색상 형식이 올바르지 않습니다.");
        }
        if (request.getColumns() == null) {
            request.setColumns(new ArrayList<WorkspaceColumnVO>());
        }
        for (WorkspaceColumnVO column : request.getColumns()) {
            if (!StringUtils.hasText(column.getName())) {
                throw badRequest("컬럼 이름을 입력하세요.");
            }
            if (column.getName().trim().length() > 50) {
                throw badRequest("컬럼 이름은 50자 이하로 입력하세요.");
            }
            if (StringUtils.hasText(column.getColor()) && !COLOR.matcher(column.getColor()).matches()) {
                throw badRequest("컬럼 색상 형식이 올바르지 않습니다.");
            }
        }
        fieldSupport.validateDefinitions(request);
        validateGroups(user, me, request);
    }

    private void validateGroups(LoginVO user, WorkspaceUserVO me, WorkspaceRoomSaveRequestVO request) throws Exception {
        if (request.getGroups() == null) {
            request.setGroups(new ArrayList<WorkspaceGroupVO>());
        }
        boolean hasAdminGroup = false;
        boolean selfAdmin = false;
        Set<Long> userIds = new LinkedHashSet<>();
        Set<Long> departmentIds = new LinkedHashSet<>();
        for (WorkspaceGroupVO group : request.getGroups()) {
            if (!StringUtils.hasText(group.getName()) || group.getName().trim().length() > 50) {
                throw badRequest("권한 그룹 이름을 확인해 주세요.");
            }
            if (!LEVELS.contains(group.getLevel())) {
                throw badRequest("권한 수준을 확인해 주세요.");
            }
            List<WorkspaceMemberVO> members = group.getMembers();
            if (members == null) {
                members = new ArrayList<>();
                group.setMembers(members);
            }
            for (WorkspaceMemberVO member : members) {
                if (member.getId() == null || !(USER.equals(member.getType()) || DEPARTMENT.equals(member.getType()))) {
                    throw badRequest("구성원을 확인해 주세요.");
                }
                if (USER.equals(member.getType())) {
                    userIds.add(member.getId());
                } else {
                    departmentIds.add(member.getId());
                }
            }
            if ("admin".equals(group.getLevel())) {
                hasAdminGroup = true;
                if (members.isEmpty()) {
                    throw badRequest("방 설정 권한 그룹에는 구성원이 1명 이상 필요합니다.");
                }
                for (WorkspaceMemberVO member : members) {
                    if (USER.equals(member.getType()) && member.getId().equals(me.getUserId())) {
                        selfAdmin = true;
                    }
                    if (DEPARTMENT.equals(member.getType()) && member.getId().equals(me.getDepartmentId())) {
                        selfAdmin = true;
                    }
                }
            }
        }
        if (!hasAdminGroup) {
            throw badRequest("방 설정 권한 그룹은 최소 1개 필요합니다.");
        }
        if (!selfAdmin) {
            throw badRequest("본인의 방 설정 권한을 제거할 수 없습니다.");
        }
        requireSameTenant(user, userIds, true);
        requireSameTenant(user, departmentIds, false);
    }

    private void requireSameTenant(LoginVO user, Set<Long> ids, boolean users) throws Exception {
        if (ids.isEmpty()) {
            return;
        }
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put("ids", new ArrayList<>(ids));
        List<Long> found = users ? workspaceDAO.selectExistingUserIds(params) : workspaceDAO.selectExistingDepartmentIds(params);
        if (found == null || new HashSet<>(found).size() != ids.size()) {
            throw badRequest("구성원을 확인해 주세요.");
        }
    }

    private String resolveView(WorkspaceRoomSaveRequestVO request) {
        String view = request.getDefaultView();
        if (!StringUtils.hasText(view)) {
            return "feed";
        }
        // 칸반은 상태가, 표는 항목이, 간트는 시작일·종료일 지정이 있어야 한다.
        if (("kanban".equals(view) && request.getColumns().isEmpty())
                || ("grid".equals(view) && request.getFields() != null && request.getFields().isEmpty())
                || ("gantt".equals(view) && request.getFields() != null
                        && (request.getStartFieldIndex() == null || request.getEndFieldIndex() == null))) {
            return "feed";
        }
        return view;
    }

    private void saveColumns(LoginVO user, WorkspaceUserVO me, Long roomId, List<WorkspaceColumnVO> requested,
            Set<Long> existingIds) throws Exception {
        Set<Long> kept = new HashSet<>();
        Long firstColumnId = null;
        for (int i = 0; i < requested.size(); i++) {
            WorkspaceColumnVO column = requested.get(i);
            Map<String, Object> params = actorParams(user, me);
            params.put("roomId", roomId);
            params.put("name", column.getName().trim());
            params.put("color", StringUtils.hasText(column.getColor()) ? column.getColor() : null);
            params.put("sortOrder", i);
            Long columnId = column.getColumnId();
            if (columnId == null) {
                columnId = workspaceDAO.insertColumn(params);
            } else {
                if (!existingIds.contains(columnId)) {
                    throw badRequest("컬럼을 확인해 주세요.");
                }
                params.put("columnId", columnId);
                workspaceDAO.updateColumn(params);
            }
            kept.add(columnId);
            if (i == 0) {
                firstColumnId = columnId;
            }
        }
        for (Long existingId : existingIds) {
            if (kept.contains(existingId)) {
                continue;
            }
            Map<String, Object> params = actorParams(user, me);
            params.put("roomId", roomId);
            params.put("columnId", existingId);
            if (workspaceDAO.countPostsInColumn(params) > 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "카드가 있는 컬럼은 삭제할 수 없습니다.");
            }
            workspaceDAO.softDeleteColumn(params);
        }
        if (existingIds.isEmpty() && firstColumnId != null) {
            Map<String, Object> params = actorParams(user, me);
            params.put("roomId", roomId);
            params.put("columnId", firstColumnId);
            workspaceDAO.assignUnplacedPostsToColumn(params);
        }
    }

    private void saveGroups(LoginVO user, WorkspaceUserVO me, Long roomId, List<WorkspaceGroupVO> groups) throws Exception {
        Map<String, Object> clear = new HashMap<>();
        clear.put("tenantId", user.getTenantId());
        clear.put("roomId", roomId);
        workspaceDAO.deleteGroupsByRoom(clear);
        for (int i = 0; i < groups.size(); i++) {
            WorkspaceGroupVO group = groups.get(i);
            Map<String, Object> params = actorParams(user, me);
            params.put("roomId", roomId);
            params.put("name", group.getName().trim());
            params.put("level", group.getLevel());
            params.put("sortOrder", i);
            Long groupId = workspaceDAO.insertGroup(params);
            Set<String> seen = new HashSet<>();
            for (WorkspaceMemberVO member : group.getMembers()) {
                if (!seen.add(member.getType() + ":" + member.getId())) {
                    continue;
                }
                Map<String, Object> memberParams = new HashMap<>();
                memberParams.put("tenantId", user.getTenantId());
                memberParams.put("groupId", groupId);
                memberParams.put("type", member.getType());
                memberParams.put("userId", USER.equals(member.getType()) ? member.getId() : null);
                memberParams.put("departmentId", DEPARTMENT.equals(member.getType()) ? member.getId() : null);
                workspaceDAO.insertMember(memberParams);
            }
        }
    }

    private WorkspaceRoomVO reload(LoginVO user, WorkspaceUserVO me, Long roomId) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put("roomId", roomId);
        WorkspaceRoomVO room = workspaceDAO.selectRoomById(params);
        if (room == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "방을 찾을 수 없습니다.");
        }
        int rank = accessService.requireRoomLevel(user, me, roomId, WorkspaceAccessService.LEVEL_READ, "");
        return fill(user, room, rank);
    }

    private WorkspaceRoomVO fill(LoginVO user, WorkspaceRoomVO room, int rank) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put("roomId", room.getRoomId());
        room.setMyLevel(accessService.levelName(rank));
        List<WorkspaceColumnVO> columns = workspaceDAO.selectColumns(params);
        room.setColumns(columns == null ? new ArrayList<WorkspaceColumnVO>() : columns);
        List<WorkspaceGroupVO> groups = workspaceDAO.selectGroups(params);
        room.setGroups(groups == null ? new ArrayList<WorkspaceGroupVO>() : groups);
        room.setFields(fieldSupport.load(user.getTenantId(), room.getRoomId()));
        List<Map<String, Object>> members = workspaceDAO.selectMembers(params);
        if (members != null) {
            for (Map<String, Object> row : members) {
                long groupId = ((Number) row.get("groupId")).longValue();
                for (WorkspaceGroupVO group : room.getGroups()) {
                    if (group.getGroupId() != null && group.getGroupId().longValue() == groupId) {
                        WorkspaceMemberVO member = new WorkspaceMemberVO();
                        member.setType((String) row.get("type"));
                        member.setId(((Number) row.get("id")).longValue());
                        Object name = row.get("name");
                        member.setName(name == null ? "(알 수 없음)" : name.toString());
                        group.getMembers().add(member);
                    }
                }
            }
        }
        return room;
    }

    private Map<String, Object> userParams(LoginVO user, WorkspaceUserVO me) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put("userId", me.getUserId());
        params.put("departmentId", me.getDepartmentId());
        return params;
    }

    private Map<String, Object> actorParams(LoginVO user, WorkspaceUserVO me) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put("actorId", user.getId());
        params.put("actorName", StringUtils.hasText(user.getName()) ? user.getName() : me.getUserName());
        return params;
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private ResponseStatusException forbidden(String message) {
        return new ResponseStatusException(HttpStatus.FORBIDDEN, message);
    }
}
