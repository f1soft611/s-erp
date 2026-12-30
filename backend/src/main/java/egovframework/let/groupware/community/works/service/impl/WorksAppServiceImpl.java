package egovframework.let.groupware.community.works.service.impl;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.works.domain.model.WorksAppSaveRequestVO;
import egovframework.let.groupware.community.works.domain.model.WorksAppVO;
import egovframework.let.groupware.community.works.domain.model.WorksColumnVO;
import egovframework.let.groupware.community.works.domain.model.WorksOptionVO;
import egovframework.let.groupware.community.works.domain.repository.WorksDAO;
import egovframework.let.groupware.community.works.service.WorksAccessService;
import egovframework.let.groupware.community.works.service.WorksAppService;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceGroupVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceMemberVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;

@Service("worksAppService")
public class WorksAppServiceImpl implements WorksAppService {

    private static final Set<String> TYPES =
            new HashSet<>(Arrays.asList("TEXT", "NUMBER", "DATE", "SELECT", "USER", "DEPARTMENT"));
    private static final Set<String> LEVELS = new HashSet<>(Arrays.asList("read", "write", "admin"));
    private static final int MAX_COLUMNS = 30;

    private final WorksDAO worksDAO;
    private final WorkspaceDAO workspaceDAO;
    private final WorkspaceAccessService menuAccess;
    private final WorksAccessService accessService;

    public WorksAppServiceImpl(WorksDAO worksDAO, WorkspaceDAO workspaceDAO, WorkspaceAccessService menuAccess,
            WorksAccessService accessService) {
        this.worksDAO = worksDAO;
        this.workspaceDAO = workspaceDAO;
        this.menuAccess = menuAccess;
        this.accessService = accessService;
    }

    @Override
    public List<WorksAppVO> listApps(LoginVO user) throws Exception {
        menuAccess.requireMenuPermission(user);
        WorkspaceUserVO me = menuAccess.requireUser(user);
        Map<String, Object> params = tenant(user);
        params.put("userId", me.getUserId());
        params.put("departmentId", me.getDepartmentId());
        List<WorksAppVO> apps = worksDAO.selectAccessibleApps(params);
        List<WorksAppVO> result = apps == null ? new ArrayList<WorksAppVO>() : apps;
        for (WorksAppVO app : result) {
            app.setMyLevel(menuAccess.levelName(app.getLevelRank()));
        }
        return result;
    }

    @Override
    public WorksAppVO getApp(LoginVO user, Long appId) throws Exception {
        menuAccess.requireMenuPermission(user);
        WorkspaceUserVO me = menuAccess.requireUser(user);
        return load(user, me, appId);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public WorksAppVO createApp(LoginVO user, WorksAppSaveRequestVO request) throws Exception {
        if (!menuAccess.requireMenuPermission(user).isCreate()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "저장 권한이 없습니다.");
        }
        WorkspaceUserVO me = menuAccess.requireUser(user);
        validate(user, me, request);
        Map<String, Object> params = actor(user, me);
        params.put("name", request.getName().trim());
        Long appId = worksDAO.insertApp(params);
        saveNotify(user, appId, request,
                saveColumns(user, me, appId, request.getColumns(), new LinkedHashMap<Long, WorksColumnVO>()));
        saveGroups(user, me, appId, request.getGroups());
        return load(user, me, appId);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public WorksAppVO updateApp(LoginVO user, Long appId, WorksAppSaveRequestVO request) throws Exception {
        menuAccess.requireMenuPermission(user);
        WorkspaceUserVO me = menuAccess.requireUser(user);
        accessService.requireAppLevel(user, me, appId, WorkspaceAccessService.LEVEL_ADMIN, "표 설정 권한이 없습니다.");
        validate(user, me, request);
        Map<String, Object> params = actor(user, me);
        params.put("appId", appId);
        params.put("name", request.getName().trim());
        params.put("expectedUpdatedAt", StringUtils.hasText(request.getUpdatedAt()) ? request.getUpdatedAt() : null);
        if (worksDAO.updateApp(params) == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "다른 사용자가 표 설정을 먼저 저장했습니다. 다시 열어 주세요.");
        }
        Map<String, Object> lookup = tenant(user);
        lookup.put("appId", appId);
        Map<Long, WorksColumnVO> existing = new LinkedHashMap<>();
        for (WorksColumnVO column : columns(lookup)) {
            existing.put(column.getColumnId(), column);
        }
        saveNotify(user, appId, request, saveColumns(user, me, appId, request.getColumns(), existing));
        saveGroups(user, me, appId, request.getGroups());
        return load(user, me, appId);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void deleteApp(LoginVO user, Long appId) throws Exception {
        menuAccess.requireMenuPermission(user);
        WorkspaceUserVO me = menuAccess.requireUser(user);
        accessService.requireAppLevel(user, me, appId, WorkspaceAccessService.LEVEL_ADMIN, "표 삭제 권한이 없습니다.");
        Map<String, Object> params = actor(user, me);
        params.put("appId", appId);
        worksDAO.softDeleteApp(params);
    }

    private WorksAppVO load(LoginVO user, WorkspaceUserVO me, Long appId) throws Exception {
        int rank = accessService.requireAppLevel(user, me, appId, WorkspaceAccessService.LEVEL_READ, "");
        Map<String, Object> params = tenant(user);
        params.put("appId", appId);
        WorksAppVO app = worksDAO.selectAppById(params);
        if (app == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "업무 표를 찾을 수 없습니다.");
        }
        app.setMyLevel(menuAccess.levelName(rank));
        app.setColumns(columns(params));
        // 담당자 컬럼이 지워졌으면 알림을 끈다.
        if (!hasColumn(app, app.getAssigneeColumnId())) {
            app.setNotify(false);
            app.setAssigneeColumnId(null);
        }
        List<WorkspaceGroupVO> groups = worksDAO.selectGroups(params);
        app.setGroups(groups == null ? new ArrayList<WorkspaceGroupVO>() : groups);
        List<Map<String, Object>> members = worksDAO.selectMembers(params);
        if (members != null) {
            for (Map<String, Object> row : members) {
                for (WorkspaceGroupVO group : app.getGroups()) {
                    if (group.getGroupId() != null
                            && group.getGroupId().longValue() == ((Number) row.get("groupId")).longValue()) {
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
        return app;
    }

    private boolean hasColumn(WorksAppVO app, Long columnId) {
        for (WorksColumnVO column : app.getColumns()) {
            if (column.getColumnId().equals(columnId)) {
                return true;
            }
        }
        return false;
    }

    private List<WorksColumnVO> columns(Map<String, Object> params) throws Exception {
        List<WorksColumnVO> columns = worksDAO.selectColumns(params);
        if (columns == null) {
            return new ArrayList<>();
        }
        for (WorksColumnVO column : columns) {
            column.setOptions(WorksJson.readOptions(column.getOptionsJson()));
        }
        return columns;
    }

    private void validate(LoginVO user, WorkspaceUserVO me, WorksAppSaveRequestVO request) throws Exception {
        if (request == null || !StringUtils.hasText(request.getName()) || request.getName().trim().length() > 100) {
            throw badRequest("표 이름은 1~100자로 입력하세요.");
        }
        List<WorksColumnVO> columns = request.getColumns();
        if (columns == null || columns.isEmpty() || columns.size() > MAX_COLUMNS) {
            throw badRequest("컬럼은 1~30개로 구성하세요.");
        }
        Set<String> names = new HashSet<>();
        for (WorksColumnVO column : columns) {
            String name = column.getName() == null ? "" : column.getName().trim();
            if (name.isEmpty() || name.length() > 50) {
                throw badRequest("컬럼 이름은 1~50자로 입력하세요.");
            }
            if (!names.add(name)) {
            throw badRequest("컬럼 이름이 중복되었습니다: " + name);
            }
            if ("작성자".equals(name) || "작성일시".equals(name)) {
                throw badRequest("작성자·작성일시는 기본 컬럼 이름입니다.");
            }
            if (!TYPES.contains(column.getType())) {
                throw badRequest("컬럼 종류를 확인해 주세요.");
            }
            validateOptions(column);
        }
        for (WorksColumnVO column : columns) {
            Integer from = column.getAutoFromIndex();
            if (from != null && (!"DEPARTMENT".equals(column.getType()) || from < 0 || from >= columns.size()
                    || !"USER".equals(columns.get(from).getType()))) {
                throw badRequest("자동 입력 기준은 사용자 컬럼만 지정할 수 있습니다.");
            }
        }
        validateNotify(request);
        validateGroups(user, me, request.getGroups());
    }

    private void validateNotify(WorksAppSaveRequestVO request) {
        if (!request.isNotify()) {
            return;
        }
        if (!isType(request, request.getAssigneeColumnIndex(), "USER")) {
            throw badRequest("알림을 받을 담당자 컬럼(사용자)을 지정하세요.");
        }
    }

    private boolean isType(WorksAppSaveRequestVO request, Integer index, String type) {
        return index != null && index >= 0 && index < request.getColumns().size()
                && type.equals(request.getColumns().get(index).getType());
    }

    private void saveNotify(LoginVO user, Long appId, WorksAppSaveRequestVO request, List<Long> columnIds)
            throws Exception {
        Map<String, Object> params = tenant(user);
        params.put("appId", appId);
        params.put("notifyYn", request.isNotify() ? "Y" : "N");
        params.put("assigneeColumnId", request.isNotify() ? columnIds.get(request.getAssigneeColumnIndex()) : null);
        worksDAO.updateAppNotify(params);
    }

    private void validateOptions(WorksColumnVO column) {
        if (!"SELECT".equals(column.getType())) {
            column.setOptions(new ArrayList<WorksOptionVO>());
            return;
        }
        if (column.getOptions() == null || column.getOptions().isEmpty()) {
            throw badRequest("선택 항목을 1개 이상 입력하세요.");
        }
        Set<String> ids = new HashSet<>();
        Set<String> labels = new HashSet<>();
        for (WorksOptionVO option : column.getOptions()) {
            if (!StringUtils.hasText(option.getId()) || !StringUtils.hasText(option.getName())
                    || !ids.add(option.getId()) || !labels.add(option.getName().trim())) {
                throw badRequest("선택 항목을 확인해 주세요.");
            }
        }
    }

    private void validateGroups(LoginVO user, WorkspaceUserVO me, List<WorkspaceGroupVO> groups) throws Exception {
        boolean selfAdmin = false;
        boolean hasAdmin = false;
        Set<Long> userIds = new LinkedHashSet<>();
        Set<Long> departmentIds = new LinkedHashSet<>();
        for (WorkspaceGroupVO group : groups == null ? new ArrayList<WorkspaceGroupVO>() : groups) {
            if (!StringUtils.hasText(group.getName()) || group.getName().trim().length() > 50
                    || !LEVELS.contains(group.getLevel()) || group.getMembers() == null) {
                throw badRequest("권한 그룹을 확인해 주세요.");
            }
            boolean admin = "admin".equals(group.getLevel());
            hasAdmin = hasAdmin || admin;
            for (WorkspaceMemberVO member : group.getMembers()) {
                boolean isUser = "USER".equals(member.getType());
                if (member.getId() == null || !(isUser || "DEPARTMENT".equals(member.getType()))) {
                    throw badRequest("구성원을 확인해 주세요.");
                }
                (isUser ? userIds : departmentIds).add(member.getId());
                if (admin && member.getId().equals(isUser ? me.getUserId() : me.getDepartmentId())) {
                    selfAdmin = true;
                }
            }
        }
        if (!hasAdmin) {
            throw badRequest("표 설정 권한 그룹은 최소 1개 필요합니다.");
        }
        if (!selfAdmin) {
            throw badRequest("본인의 표 설정 권한을 제거할 수 없습니다.");
        }
        requireSameTenant(user, userIds, true);
        requireSameTenant(user, departmentIds, false);
    }

    private void requireSameTenant(LoginVO user, Set<Long> ids, boolean users) throws Exception {
        if (ids.isEmpty()) {
            return;
        }
        Map<String, Object> params = tenant(user);
        params.put("ids", new ArrayList<>(ids));
        List<Long> found = users ? workspaceDAO.selectExistingUserIds(params)
                : workspaceDAO.selectExistingDepartmentIds(params);
        if (found == null || !new HashSet<>(found).containsAll(ids)) {
            throw badRequest("구성원을 확인해 주세요.");
        }
    }

    private List<Long> saveColumns(LoginVO user, WorkspaceUserVO me, Long appId, List<WorksColumnVO> requested,
            Map<Long, WorksColumnVO> existing) throws Exception {
        List<Long> ids = new ArrayList<>();
        for (int i = 0; i < requested.size(); i++) {
            WorksColumnVO column = requested.get(i);
            Map<String, Object> params = actor(user, me);
            params.put("appId", appId);
            params.put("name", column.getName().trim());
            params.put("type", column.getType());
            params.put("requiredYn", column.isRequired() ? "Y" : "N");
            params.put("bulkEditYn", column.isBulkEdit() ? "Y" : "N");
            params.put("optionsJson", WorksJson.write(column.getOptions()));
            params.put("sortOrder", i);
            Long columnId = column.getColumnId();
            if (columnId == null) {
                columnId = worksDAO.insertColumn(params);
            } else {
                WorksColumnVO before = existing.get(columnId);
                if (before == null) {
                    throw badRequest("컬럼을 확인해 주세요.");
                }
                requireCompatible(user, appId, before, column);
                params.put("columnId", columnId);
                worksDAO.updateColumn(params);
            }
            ids.add(columnId);
        }
        for (int i = 0; i < requested.size(); i++) {
            Integer from = requested.get(i).getAutoFromIndex();
            Map<String, Object> params = tenant(user);
            params.put("appId", appId);
            params.put("columnId", ids.get(i));
            params.put("autoFromColumnId", from == null ? null : ids.get(from));
            worksDAO.updateColumnAutoFrom(params);
        }
        for (Long columnId : existing.keySet()) {
            if (!ids.contains(columnId)) {
                Map<String, Object> params = actor(user, me);
                params.put("appId", appId);
                params.put("columnId", columnId);
                worksDAO.softDeleteColumn(params);
            }
        }
        return ids;
    }

    /** 값이 있는 컬럼의 종류 변경과, 사용 중인 선택 항목 삭제를 막는다. */
    private void requireCompatible(LoginVO user, Long appId, WorksColumnVO before, WorksColumnVO after)
            throws Exception {
        Map<String, Object> params = tenant(user);
        params.put("appId", appId);
        params.put("key", "c" + before.getColumnId());
        if (!before.getType().equals(after.getType())) {
            if (worksDAO.countRowsWithValue(params) > 0) {
                throw badRequest("값이 있는 컬럼은 종류를 바꿀 수 없습니다.");
            }
            return;
        }
        Set<String> kept = new HashSet<>();
        for (WorksOptionVO option : after.getOptions()) {
            kept.add(option.getId());
        }
        for (WorksOptionVO option : before.getOptions()) {
            if (!kept.contains(option.getId())) {
                Map<String, Object> usage = new HashMap<>(params);
                usage.put("optionId", option.getId());
                if (worksDAO.countRowsWithOption(usage) > 0) {
                    throw badRequest("사용 중인 선택 항목은 삭제할 수 없습니다.");
                }
            }
        }
    }

    private void saveGroups(LoginVO user, WorkspaceUserVO me, Long appId, List<WorkspaceGroupVO> groups)
            throws Exception {
        Map<String, Object> clear = tenant(user);
        clear.put("appId", appId);
        worksDAO.deleteGroupsByApp(clear);
        for (int i = 0; i < groups.size(); i++) {
            WorkspaceGroupVO group = groups.get(i);
            Map<String, Object> params = actor(user, me);
            params.put("appId", appId);
            params.put("name", group.getName().trim());
            params.put("level", group.getLevel());
            params.put("sortOrder", i);
            Long groupId = worksDAO.insertGroup(params);
            Set<String> seen = new HashSet<>();
            for (WorkspaceMemberVO member : group.getMembers()) {
                if (!seen.add(member.getType() + ":" + member.getId())) {
                    continue;
                }
                boolean isUser = "USER".equals(member.getType());
                Map<String, Object> memberParams = tenant(user);
                memberParams.put("groupId", groupId);
                memberParams.put("type", member.getType());
                memberParams.put("userId", isUser ? member.getId() : null);
                memberParams.put("departmentId", isUser ? null : member.getId());
                worksDAO.insertMember(memberParams);
            }
        }
    }

    private Map<String, Object> tenant(LoginVO user) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        return params;
    }

    private Map<String, Object> actor(LoginVO user, WorkspaceUserVO me) {
        Map<String, Object> params = tenant(user);
        params.put("actorId", user.getId());
        params.put("actorName", StringUtils.hasText(me.getUserName()) ? me.getUserName() : user.getName());
        return params;
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
