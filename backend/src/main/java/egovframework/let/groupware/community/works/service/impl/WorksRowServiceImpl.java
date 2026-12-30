package egovframework.let.groupware.community.works.service.impl;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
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
import egovframework.let.groupware.community.works.domain.model.WorksColumnVO;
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

@Service("worksRowService")
public class WorksRowServiceImpl implements WorksRowService {

    private static final int MAX_SIZE = 500;
    private static final int MAX_BATCH = 500;

    private final WorksDAO worksDAO;
    private final WorkspaceDAO workspaceDAO;
    private final WorkspaceAccessService menuAccess;
    private final WorksAccessService accessService;

    public WorksRowServiceImpl(WorksDAO worksDAO, WorkspaceDAO workspaceDAO, WorkspaceAccessService menuAccess,
            WorksAccessService accessService) {
        this.worksDAO = worksDAO;
        this.workspaceDAO = workspaceDAO;
        this.menuAccess = menuAccess;
        this.accessService = accessService;
    }

    @Override
    public WorksRowPageVO listRows(LoginVO user, Long appId, int page, int size, String keyword, String filters,
            String createdFrom, String createdTo) throws Exception {
        require(user, appId, WorkspaceAccessService.LEVEL_READ, "");
        int pageNo = Math.max(page, 1);
        int pageSize = size <= 0 ? 100 : Math.min(size, MAX_SIZE);
        Map<String, Object> params = tenant(user);
        params.put("appId", appId);
        params.put("size", pageSize);
        params.put("offset", (pageNo - 1) * pageSize);
        params.put("keyword", StringUtils.hasText(keyword) ? WorksRowFilters.likeEscape(keyword.trim()) : null);
        // 행이 많아져도 전체를 훑지 않도록 작성일 범위를 항상 건다. 비어 있으면 최근 한 달.
        LocalDate to = date(createdTo, LocalDate.now());
        params.put("createdTo", to.toString());
        params.put("createdFrom", date(createdFrom, to.minusMonths(1)).toString());
        List<WorksColumnVO> columns = columns(user, appId);
        params.put("filters", WorksRowFilters.parse(columns, filters));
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

    private LocalDate date(String value, LocalDate fallback) {
        if (!StringUtils.hasText(value)) {
            return fallback;
        }
        try {
            return LocalDate.parse(value.trim());
        } catch (DateTimeParseException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "작성일을 확인해 주세요.");
        }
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

        for (WorksRowVO row : batch.getCreated()) {
            Map<String, Object> params = actor(user, me, appId);
            params.put("valuesJson", WorksJson.write(row.getValues()));
            worksDAO.insertRow(params);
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
