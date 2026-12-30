package egovframework.let.groupware.community.works.service.impl;

import java.util.ArrayList;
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
import egovframework.let.groupware.community.works.domain.model.WorksAppVO;
import egovframework.let.groupware.community.works.domain.model.WorksColumnVO;
import egovframework.let.groupware.community.works.domain.model.WorksImportRowVO;
import egovframework.let.groupware.community.works.domain.model.WorksOptionVO;
import egovframework.let.groupware.community.works.domain.model.WorksRowBatchRequestVO;
import egovframework.let.groupware.community.works.domain.model.WorksRowPageVO;
import egovframework.let.groupware.community.works.domain.model.WorksRowVO;
import egovframework.let.groupware.community.works.domain.repository.WorksDAO;
import egovframework.let.groupware.community.works.service.WorksAccessService;
import egovframework.let.groupware.community.works.service.WorksRowService;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;
import egovframework.let.groupware.notification.service.NotificationService;
import egovframework.let.system.history.change.domain.model.SystemChangeHistorySearchVO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

@Service("worksRowService")
public class WorksRowServiceImpl implements WorksRowService {

    private static final int MAX_SIZE = 500;
    private static final int MAX_BATCH = 500;
    private static final int MAX_IMPORT_ERRORS = 10;

    private final WorksDAO worksDAO;
    private final WorkspaceDAO workspaceDAO;
    private final WorkspaceAccessService menuAccess;
    private final WorksAccessService accessService;
    private final NotificationService notificationService;
    private final SystemChangeHistoryService changeHistory;

    public WorksRowServiceImpl(WorksDAO worksDAO, WorkspaceDAO workspaceDAO, WorkspaceAccessService menuAccess,
            WorksAccessService accessService, NotificationService notificationService,
            SystemChangeHistoryService changeHistory) {
        this.worksDAO = worksDAO;
        this.workspaceDAO = workspaceDAO;
        this.menuAccess = menuAccess;
        this.accessService = accessService;
        this.notificationService = notificationService;
        this.changeHistory = changeHistory;
    }

    @Override
    public WorksRowPageVO listRows(LoginVO user, Long appId, int page, int size, String keyword, String filters,
            String createdFrom, String createdTo) throws Exception {
        require(user, appId, WorkspaceAccessService.LEVEL_READ, "");
        int pageNo = Math.max(page, 1);
        int pageSize = size <= 0 ? 100 : Math.min(size, MAX_SIZE);
        List<WorksColumnVO> columns = columns(user, appId);
        Map<String, Object> params = WorksRowSearch.params(user.getTenantId(), appId, columns, keyword, filters,
                createdFrom, createdTo);
        params.put("size", pageSize);
        params.put("offset", (pageNo - 1) * pageSize);
        List<WorksRowVO> rows = worksDAO.selectRows(params);
        if (rows == null) {
            rows = new ArrayList<>();
        }
        for (WorksRowVO row : rows) {
            row.setValues(WorksJson.readValues(row.getValuesJson()));
        }
        fillLabels(user, columns, rows);
        return new WorksRowPageVO(rows, worksDAO.countRows(params), pageNo, pageSize);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void saveRows(LoginVO user, Long appId, WorksRowBatchRequestVO batch) throws Exception {
        WorkspaceUserVO me = require(user, appId, WorkspaceAccessService.LEVEL_WRITE, "입력 권한이 없습니다.");
        if (batch == null || batch.getCreated().size() + batch.getUpdated().size() + batch.getDeleted().size() > MAX_BATCH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "한 번에 500행까지 저장할 수 있습니다.");
        }
        List<WorksColumnVO> columns = columns(user, appId);
        for (WorksRowVO row : batch.getCreated()) {
            row.setValues(WorksValueValidator.validate(columns, row.getValues()));
        }
        for (WorksRowVO row : batch.getUpdated()) {
            row.setValues(WorksValueValidator.validateChanges(columns, row.getValues()));
        }
        requireSameTenant(user, columns, batch);
        // 이력과 알림은 저장 전 값이 필요하다.
        Map<String, Object> lookup = tenant(user);
        lookup.put("appId", appId);
        WorksAppVO app = worksDAO.selectAppById(lookup);
        Map<Long, WorksRowVO> stored = stored(user, appId, batch);
        Map<Long, Integer> removed = new HashMap<>();
        Map<Long, List<Map<String, Object>>> assigned = assignments(me, app, columns, batch, stored, removed);
        List<Long> createdIds = new ArrayList<>();

        for (WorksRowVO row : batch.getCreated()) {
            Map<String, Object> params = actor(user, me, appId);
            params.put("valuesJson", WorksJson.write(row.getValues()));
            createdIds.add(worksDAO.insertRow(params));
        }
        for (WorksRowVO row : batch.getUpdated()) {
            Map<String, Object> params = actor(user, me, appId);
            params.put("rowId", row.getRowId());
            params.put("expectedUpdatedAt", row.getUpdatedAt());
            params.put("valuesJson", WorksJson.write(row.getValues()));
            requireApplied(worksDAO.updateRow(params));
        }
        for (WorksRowVO row : batch.getDeleted()) {
            Map<String, Object> params = actor(user, me, appId);
            params.put("rowId", row.getRowId());
            params.put("expectedUpdatedAt", row.getUpdatedAt());
            requireApplied(worksDAO.softDeleteRow(params));
        }
        recordHistory(user, app, columns, batch, stored, createdIds);
        notifyAssignees(user, appId, app, columns, assigned, removed);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public int importRows(LoginVO user, Long appId, List<WorksImportRowVO> rows) throws Exception {
        require(user, appId, WorkspaceAccessService.LEVEL_WRITE, "입력 권한이 없습니다.");
        if (rows == null || rows.isEmpty() || rows.size() > MAX_BATCH) {
            throw badRequest("한 번에 1~500행을 올릴 수 있습니다.");
        }
        List<WorksColumnVO> columns = columns(user, appId);
        requireKnownHeaders(columns, rows);
        List<Map<String, Object>> users = worksDAO.selectImportUsers(tenant(user));
        List<Map<String, Object>> departments = worksDAO.selectImportDepartments(tenant(user));
        WorksRowBatchRequestVO batch = new WorksRowBatchRequestVO();
        List<String> errors = new ArrayList<>();
        for (WorksImportRowVO row : rows) {
            try {
                WorksRowVO created = new WorksRowVO();
                created.setValues(WorksValueValidator.validate(columns, imported(columns, row, users, departments)));
                batch.getCreated().add(created);
            } catch (ResponseStatusException e) {
                errors.add(row.getRowNumber() + "행 " + e.getReason());
            }
        }
        if (!errors.isEmpty()) {
            String shown = String.join("\n", errors.subList(0, Math.min(errors.size(), MAX_IMPORT_ERRORS)));
            throw badRequest(errors.size() > MAX_IMPORT_ERRORS
                    ? shown + "\n외 " + (errors.size() - MAX_IMPORT_ERRORS) + "건" : shown);
        }
        // 화면 저장과 같은 경로로 넣어 이력과 알림이 똑같이 남는다.
        saveRows(user, appId, batch);
        return batch.getCreated().size();
    }

    private void requireKnownHeaders(List<WorksColumnVO> columns, List<WorksImportRowVO> rows) {
        Set<String> names = new HashSet<>();
        for (WorksColumnVO column : columns) {
            names.add(column.getName());
        }
        for (WorksImportRowVO row : rows) {
            for (String header : row.getValues().keySet()) {
                if (!names.contains(header)) {
                    throw badRequest("표에 없는 열입니다: " + header);
                }
            }
        }
    }

    /** 화면 표시 글자를 저장 값으로 바꾼다. 형식 확인은 값 검증이 한다. */
    private Map<String, Object> imported(List<WorksColumnVO> columns, WorksImportRowVO row,
            List<Map<String, Object>> users, List<Map<String, Object>> departments) {
        Map<String, Object> values = new LinkedHashMap<>();
        Map<Long, Object> userDepartments = new HashMap<>();
        for (WorksColumnVO column : columns) {
            String text = row.getValues().get(column.getName());
            text = text == null ? "" : text.trim();
            if (text.isEmpty()) {
                continue;
            }
            Object value = text;
            if ("SELECT".equals(column.getType())) {
                for (WorksOptionVO option : column.getOptions()) {
                    if (option.getName().equals(text)) {
                        value = option.getId();
                    }
                }
            } else if ("USER".equals(column.getType())) {
                Map<String, Object> found = find(column, users, "employeeNo", text);
                value = found.get("id");
                userDepartments.put(column.getColumnId(), found.get("departmentId"));
            } else if ("DEPARTMENT".equals(column.getType())) {
                value = find(column, departments, null, text).get("id");
            }
            values.put("c" + column.getColumnId(), value);
        }
        for (WorksColumnVO column : columns) {
            Object department = userDepartments.get(column.getAutoFromColumnId());
            if ("DEPARTMENT".equals(column.getType()) && department != null) {
                values.putIfAbsent("c" + column.getColumnId(), department);
            }
        }
        return values;
    }

    /** 코드(사번)가 먼저, 없으면 이름. 이름이 같은 대상이 여럿이면 고를 수 없다. */
    private Map<String, Object> find(WorksColumnVO column, List<Map<String, Object>> directory, String codeKey,
            String text) {
        List<Map<String, Object>> named = new ArrayList<>();
        for (Map<String, Object> entry : directory) {
            if (codeKey != null && text.equals(entry.get(codeKey))) {
                return entry;
            }
            if (text.equals(entry.get("name"))) {
                named.add(entry);
            }
        }
        if (named.size() == 1) {
            return named.get(0);
        }
        String reason = named.isEmpty() ? "찾을 수 없습니다: " + text
                : "이름이 같은 대상이 여럿입니다" + (codeKey == null ? ": " : ". 사번을 입력하세요: ") + text;
        throw badRequest(column.getName() + ": " + reason);
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    @Override
    public SystemChangeHistoryService.ChangeHistoryPage rowHistory(LoginVO user, Long appId, Long rowId, int page,
            int size) throws Exception {
        require(user, appId, WorkspaceAccessService.LEVEL_READ, "");
        Map<String, Object> params = tenant(user);
        params.put("appId", appId);
        params.put("rowId", rowId);
        if (worksDAO.countRowInApp(params) == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "행을 찾을 수 없습니다.");
        }
        SystemChangeHistorySearchVO search = new SystemChangeHistorySearchVO();
        search.setTenantId(user.getTenantId());
        search.setDocType(ChangeDoc.WORKS_ROW.name());
        search.setDocId(rowId);
        search.setPage(page);
        search.setSize(size);
        return changeHistory.searchByDocument(search);
    }

    /** 수정·삭제 대상의 저장 전 값. */
    private Map<Long, WorksRowVO> stored(LoginVO user, Long appId, WorksRowBatchRequestVO batch) throws Exception {
        List<Long> ids = new ArrayList<>();
        for (WorksRowVO row : batch.getUpdated()) {
            ids.add(row.getRowId());
        }
        for (WorksRowVO row : batch.getDeleted()) {
            ids.add(row.getRowId());
        }
        Map<Long, WorksRowVO> result = new HashMap<>();
        if (ids.isEmpty()) {
            return result;
        }
        Map<String, Object> params = tenant(user);
        params.put("appId", appId);
        params.put("ids", ids);
        List<WorksRowVO> rows = worksDAO.selectRowValues(params);
        if (rows != null) {
            for (WorksRowVO row : rows) {
                row.setValues(WorksJson.readValues(row.getValuesJson()));
                result.put(row.getRowId(), row);
            }
        }
        return result;
    }

    private Map<String, Object> merged(WorksRowVO saved, WorksRowVO change) {
        Map<String, Object> merged = new LinkedHashMap<>(saved.getValues());
        merged.putAll(change.getValues());
        return merged;
    }

    /** 이력은 컬럼 이름과 화면에 보이는 값으로 남긴다. 표 권한이 필요하므로 공통 이력 화면에는 내보내지 않는다. */
    private void recordHistory(LoginVO user, WorksAppVO app, List<WorksColumnVO> columns,
            WorksRowBatchRequestVO batch, Map<Long, WorksRowVO> stored, List<Long> createdIds) throws Exception {
        List<WorksRowVO> all = new ArrayList<>(batch.getCreated());
        all.addAll(batch.getUpdated());
        all.addAll(stored.values());
        Map<Long, String> users = names(user, ids(columns, all, "USER"), true);
        Map<Long, String> departments = names(user, ids(columns, all, "DEPARTMENT"), false);
        String docNo = app == null ? null : app.getName();
        for (int i = 0; i < batch.getCreated().size(); i++) {
            changeHistory.recordCreate(ChangeDoc.WORKS_ROW, user.getTenantId(), user.getId(), createdIds.get(i), docNo,
                    snapshot(columns, batch.getCreated().get(i).getValues(), users, departments));
        }
        for (WorksRowVO row : batch.getUpdated()) {
            WorksRowVO saved = stored.get(row.getRowId());
            if (saved != null) {
                changeHistory.recordUpdate(ChangeDoc.WORKS_ROW, user.getTenantId(), user.getId(), row.getRowId(), docNo,
                        snapshot(columns, saved.getValues(), users, departments),
                        snapshot(columns, merged(saved, row), users, departments));
            }
        }
        for (WorksRowVO row : batch.getDeleted()) {
            WorksRowVO saved = stored.get(row.getRowId());
            if (saved != null) {
                changeHistory.recordDelete(ChangeDoc.WORKS_ROW, user.getTenantId(), user.getId(), row.getRowId(), docNo,
                        snapshot(columns, saved.getValues(), users, departments));
            }
        }
    }

    private Map<String, Object> snapshot(List<WorksColumnVO> columns, Map<String, Object> values,
            Map<Long, String> users, Map<Long, String> departments) {
        Map<String, Object> result = new LinkedHashMap<>();
        for (WorksColumnVO column : columns) {
            Object value = values.get("c" + column.getColumnId());
            if (value instanceof Number && "USER".equals(column.getType())) {
                value = users.get(((Number) value).longValue());
            } else if (value instanceof Number && "DEPARTMENT".equals(column.getType())) {
                value = departments.get(((Number) value).longValue());
            } else if (value != null && "SELECT".equals(column.getType())) {
                for (WorksOptionVO option : column.getOptions()) {
                    if (option.getId().equals(value)) {
                        value = option.getName();
                        break;
                    }
                }
            }
            result.put(column.getName(), value);
        }
        return result;
    }

    /** 사용자별로 알릴 행. 등록은 담당자에게, 수정·삭제는 담당자와 작성자에게 알린다. 본인은 제외한다. */
    private Map<Long, List<Map<String, Object>>> assignments(WorkspaceUserVO me, WorksAppVO app,
            List<WorksColumnVO> columns, WorksRowBatchRequestVO batch, Map<Long, WorksRowVO> stored,
            Map<Long, Integer> removed) {
        Map<Long, List<Map<String, Object>>> result = new LinkedHashMap<>();
        String assigneeKey = app == null || !app.isNotify() ? null : key(columns, app.getAssigneeColumnId(), "USER");
        if (assigneeKey == null) {
            return result;
        }
        for (WorksRowVO row : batch.getCreated()) {
            add(result, me, userId(row.getValues().get(assigneeKey)), row.getValues());
        }
        for (WorksRowVO row : batch.getUpdated()) {
            WorksRowVO saved = stored.get(row.getRowId());
            if (saved == null) {
                continue;
            }
            Map<String, Object> merged = merged(saved, row);
            if (row.getValues().keySet().stream().anyMatch(column -> changed(saved.getValues(), merged, column))) {
                concerned(saved, userId(merged.get(assigneeKey)))
                        .forEach(userId -> add(result, me, userId, merged));
            }
        }
        for (WorksRowVO row : batch.getDeleted()) {
            WorksRowVO saved = stored.get(row.getRowId());
            if (saved == null) {
                continue;
            }
            for (Long userId : concerned(saved, userId(saved.getValues().get(assigneeKey)))) {
                add(result, me, userId, saved.getValues());
                removed.merge(userId, 1, Integer::sum);
            }
        }
        return result;
    }

    /** 담당자와 작성자(같으면 한 명). */
    private Set<Long> concerned(WorksRowVO saved, Long assignee) {
        Set<Long> ids = new LinkedHashSet<>();
        ids.add(assignee);
        ids.add(saved.getCreatorUserId());
        ids.remove(null);
        return ids;
    }

    private String key(List<WorksColumnVO> columns, Long columnId, String type) {
        for (WorksColumnVO column : columns) {
            if (column.getColumnId().equals(columnId) && type.equals(column.getType())) {
                return "c" + columnId;
            }
        }
        return null;
    }

    private boolean changed(Map<String, Object> old, Map<String, Object> merged, String key) {
        return !String.valueOf(old.get(key)).equals(String.valueOf(merged.get(key)));
    }

    private Long userId(Object value) {
        return value instanceof Number ? ((Number) value).longValue() : null;
    }

    private void add(Map<Long, List<Map<String, Object>>> result, WorkspaceUserVO me, Long userId,
            Map<String, Object> values) {
        if (userId != null && !userId.equals(me.getUserId())) {
            result.computeIfAbsent(userId, id -> new ArrayList<>()).add(values);
        }
    }

    /** 한 번의 저장은 사용자별 1건. 표를 조회할 수 없는 사용자에게는 보내지 않는다. */
    private void notifyAssignees(LoginVO user, Long appId, WorksAppVO app, List<WorksColumnVO> columns,
            Map<Long, List<Map<String, Object>>> assigned, Map<Long, Integer> removed) throws Exception {
        if (assigned.isEmpty()) {
            return;
        }
        Map<String, Object> params = tenant(user);
        params.put("appId", appId);
        params.put("ids", new ArrayList<>(assigned.keySet()));
        List<Long> readers = worksDAO.selectReaderUserIds(params);
        if (readers == null || readers.isEmpty()) {
            return;
        }
        Long notifyId = worksDAO.insertNotify(params);
        for (Long userId : readers) {
            List<Map<String, Object>> rows = assigned.get(userId);
            if (rows == null) {
                continue;
            }
            int deleted = removed.getOrDefault(userId, 0);
            String summary = app.getName() + ": " + (deleted == rows.size() ? "삭제 " : "") + rows.size() + "건"
                    + (deleted > 0 && deleted < rows.size() ? " (삭제 " + deleted + "건)" : "");
            Object first = rows.size() == 1 ? firstText(columns, rows.get(0)) : null;
            if (first != null) {
                summary += " · " + first;
            }
            notificationService.createEvent(user.getTenantId(), userId, "WORKS_ROW_CHANGED", "WORKS_EVENT", notifyId,
                    "Works 업무 알림", summary.length() > 500 ? summary.substring(0, 500) : summary);
        }
    }

    private Object firstText(List<WorksColumnVO> columns, Map<String, Object> values) {
        for (WorksColumnVO column : columns) {
            if ("TEXT".equals(column.getType())) {
                return values.get("c" + column.getColumnId());
            }
        }
        return null;
    }

    private void requireApplied(int count) {
        if (count == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "다른 사용자가 먼저 저장한 행이 있습니다. 다시 조회해 주세요.");
        }
    }

    private WorkspaceUserVO require(LoginVO user, Long appId, int level, String message) throws Exception {
        menuAccess.requireMenuPermission(user);
        WorkspaceUserVO me = menuAccess.requireUser(user);
        accessService.requireAppLevel(user, me, appId, level, message);
        return me;
    }

    private List<WorksColumnVO> columns(LoginVO user, Long appId) throws Exception {
        Map<String, Object> params = tenant(user);
        params.put("appId", appId);
        List<WorksColumnVO> columns = worksDAO.selectColumns(params);
        if (columns == null) {
            return new ArrayList<>();
        }
        for (WorksColumnVO column : columns) {
            column.setOptions(WorksJson.readOptions(column.getOptionsJson()));
        }
        return columns;
    }

    private Set<Long> ids(List<WorksColumnVO> columns, List<WorksRowVO> rows, String type) {
        Set<Long> ids = new LinkedHashSet<>();
        for (WorksColumnVO column : columns) {
            if (!type.equals(column.getType())) {
                continue;
            }
            for (WorksRowVO row : rows) {
                Object value = row.getValues().get("c" + column.getColumnId());
                if (value instanceof Number) {
                    ids.add(((Number) value).longValue());
                }
            }
        }
        return ids;
    }

    private void requireSameTenant(LoginVO user, List<WorksColumnVO> columns, WorksRowBatchRequestVO batch)
            throws Exception {
        List<WorksRowVO> rows = new ArrayList<>(batch.getCreated());
        rows.addAll(batch.getUpdated());
        for (String type : new String[] { "USER", "DEPARTMENT" }) {
            Set<Long> ids = ids(columns, rows, type);
            if (ids.isEmpty()) {
                continue;
            }
            Map<String, Object> params = tenant(user);
            params.put("ids", new ArrayList<>(ids));
            List<Long> found = "USER".equals(type) ? workspaceDAO.selectExistingUserIds(params)
                    : workspaceDAO.selectExistingDepartmentIds(params);
            if (found == null || !new HashSet<>(found).containsAll(ids)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "사용자·부서를 확인해 주세요.");
            }
        }
    }

    private Map<Long, String> names(LoginVO user, Set<Long> ids, boolean users) throws Exception {
        Map<Long, String> names = new HashMap<>();
        if (ids.isEmpty()) {
            return names;
        }
        Map<String, Object> params = tenant(user);
        params.put("ids", new ArrayList<>(ids));
        List<Map<String, Object>> found =
                users ? worksDAO.selectUserNames(params) : worksDAO.selectDepartmentNames(params);
        if (found != null) {
            for (Map<String, Object> row : found) {
                names.put(((Number) row.get("id")).longValue(), String.valueOf(row.get("name")));
            }
        }
        return names;
    }

    private void fillLabels(LoginVO user, List<WorksColumnVO> columns, List<WorksRowVO> rows) throws Exception {
        Map<Long, String> users = names(user, ids(columns, rows, "USER"), true);
        Map<Long, String> departments = names(user, ids(columns, rows, "DEPARTMENT"), false);
        for (WorksColumnVO column : columns) {
            String key = "c" + column.getColumnId();
            for (WorksRowVO row : rows) {
                Object value = row.getValues().get(key);
                if (value == null) {
                    continue;
                }
                if ("USER".equals(column.getType()) && value instanceof Number) {
                    row.getLabels().put(key, users.get(((Number) value).longValue()));
                } else if ("DEPARTMENT".equals(column.getType()) && value instanceof Number) {
                    row.getLabels().put(key, departments.get(((Number) value).longValue()));
                } else if ("SELECT".equals(column.getType())) {
                    for (WorksOptionVO option : column.getOptions()) {
                        if (option.getId().equals(value)) {
                            row.getLabels().put(key, option.getName());
                        }
                    }
                }
            }
        }
    }

    private Map<String, Object> tenant(LoginVO user) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        return params;
    }

    private Map<String, Object> actor(LoginVO user, WorkspaceUserVO me, Long appId) {
        Map<String, Object> params = tenant(user);
        params.put("appId", appId);
        params.put("actorId", user.getId());
        params.put("actorName", StringUtils.hasText(me.getUserName()) ? me.getUserName() : user.getName());
        return params;
    }
}
