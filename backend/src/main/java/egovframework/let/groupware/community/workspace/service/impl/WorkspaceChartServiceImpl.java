package egovframework.let.groupware.community.workspace.service.impl;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.works.domain.model.WorksChartPointVO;
import egovframework.let.groupware.community.works.domain.model.WorksChartResultVO;
import egovframework.let.groupware.community.works.domain.model.WorksChartVO;
import egovframework.let.groupware.community.works.domain.model.WorksOptionVO;
import egovframework.let.groupware.community.works.domain.repository.WorksDAO;
import egovframework.let.groupware.community.works.service.impl.WorksJson;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceColumnVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceFieldVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;
import egovframework.let.groupware.community.workspace.service.WorkspaceChartService;

@Service("workspaceChartService")
public class WorkspaceChartServiceImpl implements WorkspaceChartService {

    /** 표 보기에서 상태 열이 쓰는 번호. 항목 번호(1부터)와 겹치지 않는다. */
    static final long STATUS_ID = -1L;
    private static final int MAX_CHARTS = 4;
    private static final Set<String> TYPES = new HashSet<>(Arrays.asList("BAR", "DONUT", "COLUMN"));
    private static final String EMPTY_LABEL = "(없음)";

    private final WorkspaceDAO workspaceDAO;
    private final WorksDAO worksDAO;
    private final WorkspaceAccessService accessService;
    private final WorkspaceFieldSupport fieldSupport;

    public WorkspaceChartServiceImpl(WorkspaceDAO workspaceDAO, WorksDAO worksDAO,
            WorkspaceAccessService accessService, WorkspaceFieldSupport fieldSupport) {
        this.workspaceDAO = workspaceDAO;
        this.worksDAO = worksDAO;
        this.accessService = accessService;
        this.fieldSupport = fieldSupport;
    }

    @Override
    public WorksChartResultVO listCharts(LoginVO user, Long roomId, String keyword, String createdFrom,
            String createdTo, String filters, String statusIds) throws Exception {
        Map<String, Object> mine = mine(user, roomId);
        List<WorkspaceFieldVO> groups = groups(user, roomId);
        String stored = workspaceDAO.selectChartSettings(mine);
        List<WorksChartVO> charts = new ArrayList<>();
        for (WorksChartVO chart : stored == null ? defaults(groups) : WorksJson.readCharts(stored)) {
            // 저장한 뒤 지워진 항목의 차트는 보여 주지 않는다.
            if (fits(groups, chart)) {
                charts.add(chart);
            }
        }
        Map<String, Object> search = WorkspaceSheetCondition.params(fieldSupport, user.getTenantId(), roomId, keyword,
                createdFrom, createdTo, filters, statusIds);
        for (WorksChartVO chart : charts) {
            chart.setData(data(user, field(groups, chart.getGroupColumnId()), chart, search));
        }
        return new WorksChartResultVO(stored != null, charts);
    }

    @Override
    public void saveCharts(LoginVO user, Long roomId, List<WorksChartVO> charts) throws Exception {
        Map<String, Object> params = mine(user, roomId);
        if (charts == null || charts.size() > MAX_CHARTS) {
            throw badRequest("차트는 " + MAX_CHARTS + "개까지 만들 수 있습니다.");
        }
        List<WorkspaceFieldVO> groups = groups(user, roomId);
        for (WorksChartVO chart : charts) {
            if (chart == null || !fits(groups, chart)) {
                throw badRequest("차트 설정을 확인해 주세요.");
            }
            chart.setData(null);
            if ("COUNT".equals(chart.getMeasure())) {
                chart.setSumColumnId(null);
            }
        }
        params.put("chartsJson", WorksJson.write(charts));
        workspaceDAO.upsertChartSettings(params);
    }

    @Override
    public void resetCharts(LoginVO user, Long roomId) throws Exception {
        workspaceDAO.deleteChartSettings(mine(user, roomId));
    }

    private Map<String, Object> mine(LoginVO user, Long roomId) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        accessService.requireRoomLevel(user, me, roomId, WorkspaceAccessService.LEVEL_READ, "");
        Map<String, Object> params = tenant(user);
        params.put("roomId", roomId);
        params.put("userId", me.getUserId());
        return params;
    }

    /** 묶을 수 있는 것: 상태(선택지는 칸반 컬럼)와 방의 항목. */
    private List<WorkspaceFieldVO> groups(LoginVO user, Long roomId) throws Exception {
        Map<String, Object> params = tenant(user);
        params.put("roomId", roomId);
        List<WorkspaceFieldVO> groups = new ArrayList<>();
        List<WorkspaceColumnVO> statuses = workspaceDAO.selectColumns(params);
        if (statuses != null && !statuses.isEmpty()) {
            WorkspaceFieldVO status = new WorkspaceFieldVO();
            status.setFieldId(STATUS_ID);
            status.setName("상태");
            status.setType("SELECT");
            List<WorksOptionVO> options = new ArrayList<>();
            for (WorkspaceColumnVO column : statuses) {
                WorksOptionVO option = new WorksOptionVO();
                option.setId(String.valueOf(column.getColumnId()));
                option.setName(column.getName());
                options.add(option);
            }
            status.setOptions(options);
            groups.add(status);
        }
        groups.addAll(fieldSupport.load(user.getTenantId(), roomId));
        return groups;
    }

    /** 첫 선택(상태가 먼저) 건수, 월별, 부서별, 둘째 선택 중 만들 수 있는 것. */
    private List<WorksChartVO> defaults(List<WorkspaceFieldVO> groups) {
        WorkspaceFieldVO number = first(groups, "NUMBER", 0);
        List<WorksChartVO> charts = new ArrayList<>();
        add(charts, first(groups, "SELECT", 0), null, "DONUT");
        add(charts, first(groups, "DATE", 0), number, "COLUMN");
        add(charts, first(groups, "DEPARTMENT", 0), number, "BAR");
        add(charts, first(groups, "SELECT", 1), number, "BAR");
        return charts;
    }

    private void add(List<WorksChartVO> charts, WorkspaceFieldVO group, WorkspaceFieldVO sum, String type) {
        if (group == null) {
            return;
        }
        WorksChartVO chart = new WorksChartVO();
        chart.setGroupColumnId(group.getFieldId());
        chart.setMeasure(sum == null ? "COUNT" : "SUM");
        chart.setSumColumnId(sum == null ? null : sum.getFieldId());
        chart.setType(type);
        charts.add(chart);
    }

    private WorkspaceFieldVO first(List<WorkspaceFieldVO> groups, String type, int skip) {
        int seen = 0;
        for (WorkspaceFieldVO field : groups) {
            if (type.equals(field.getType()) && seen++ == skip) {
                return field;
            }
        }
        return null;
    }

    private boolean fits(List<WorkspaceFieldVO> groups, WorksChartVO chart) {
        WorkspaceFieldVO group = field(groups, chart.getGroupColumnId());
        if (group == null || "NUMBER".equals(group.getType()) || "PROGRESS".equals(group.getType()) || !TYPES.contains(chart.getType())) {
            return false;
        }
        if ("COUNT".equals(chart.getMeasure())) {
            return true;
        }
        WorkspaceFieldVO sum = field(groups, chart.getSumColumnId());
        return "SUM".equals(chart.getMeasure()) && sum != null && "NUMBER".equals(sum.getType());
    }

    private WorkspaceFieldVO field(List<WorkspaceFieldVO> groups, Long fieldId) {
        for (WorkspaceFieldVO field : groups) {
            if (field.getFieldId().equals(fieldId)) {
                return field;
            }
        }
        return null;
    }

    private List<WorksChartPointVO> data(LoginVO user, WorkspaceFieldVO group, WorksChartVO chart,
            Map<String, Object> search) throws Exception {
        boolean monthly = "DATE".equals(group.getType());
        Map<String, Object> params = new HashMap<>(search);
        params.put("byStatus", group.getFieldId() == STATUS_ID);
        params.put("groupKey", "f" + group.getFieldId());
        params.put("sumKey", "SUM".equals(chart.getMeasure()) ? "f" + chart.getSumColumnId() : null);
        params.put("monthly", monthly);
        List<Map<String, Object>> rows = workspaceDAO.selectChartData(params);
        if (rows == null) {
            rows = new ArrayList<>();
        }
        Map<String, String> names = names(user, group, rows);
        List<WorksChartPointVO> points = new ArrayList<>();
        for (Map<String, Object> row : rows) {
            String key = row.get("group_key") == null ? null : String.valueOf(row.get("group_key"));
            String label = key == null ? EMPTY_LABEL : names == null ? key : names.getOrDefault(key, "(알 수 없음)");
            points.add(new WorksChartPointVO(key, label, new BigDecimal(String.valueOf(row.get("amount")))));
        }
        // 날짜는 오래된 달부터, 나머지는 값이 큰 순.
        points.sort(monthly
                ? Comparator.comparing(WorksChartPointVO::getKey, Comparator.nullsLast(Comparator.<String>naturalOrder()))
                : Comparator.comparing(WorksChartPointVO::getValue).reversed());
        return points;
    }

    /** 키를 화면 이름으로 바꿀 표. 키가 곧 이름인 종류는 null. */
    private Map<String, String> names(LoginVO user, WorkspaceFieldVO group, List<Map<String, Object>> rows)
            throws Exception {
        Map<String, String> names = new HashMap<>();
        if ("SELECT".equals(group.getType())) {
            for (WorksOptionVO option : group.getOptions()) {
                names.put(option.getId(), option.getName());
            }
            return names;
        }
        boolean users = "USER".equals(group.getType());
        if (!users && !"DEPARTMENT".equals(group.getType())) {
            return null;
        }
        List<Long> ids = new ArrayList<>();
        for (Map<String, Object> row : rows) {
            Object key = row.get("group_key");
            if (key != null && String.valueOf(key).matches("\\d+")) {
                ids.add(Long.valueOf(String.valueOf(key)));
            }
        }
        if (ids.isEmpty()) {
            return names;
        }
        Map<String, Object> params = tenant(user);
        params.put("ids", ids);
        List<Map<String, Object>> found =
                users ? worksDAO.selectUserNames(params) : worksDAO.selectDepartmentNames(params);
        if (found != null) {
            for (Map<String, Object> row : found) {
                names.put(String.valueOf(row.get("id")), String.valueOf(row.get("name")));
            }
        }
        return names;
    }

    private Map<String, Object> tenant(LoginVO user) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        return params;
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
