package egovframework.let.groupware.community.works.service.impl;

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
import egovframework.let.groupware.community.works.domain.model.WorksColumnVO;
import egovframework.let.groupware.community.works.domain.model.WorksOptionVO;
import egovframework.let.groupware.community.works.domain.repository.WorksDAO;
import egovframework.let.groupware.community.works.service.WorksAccessService;
import egovframework.let.groupware.community.works.service.WorksChartService;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;

@Service("worksChartService")
public class WorksChartServiceImpl implements WorksChartService {

    private static final int MAX_CHARTS = 4;
    private static final Set<String> TYPES = new HashSet<>(Arrays.asList("BAR", "DONUT", "COLUMN"));
    private static final String EMPTY_LABEL = "(없음)";

    private final WorksDAO worksDAO;
    private final WorkspaceAccessService menuAccess;
    private final WorksAccessService accessService;

    public WorksChartServiceImpl(WorksDAO worksDAO, WorkspaceAccessService menuAccess,
            WorksAccessService accessService) {
        this.worksDAO = worksDAO;
        this.menuAccess = menuAccess;
        this.accessService = accessService;
    }

    @Override
    public WorksChartResultVO listCharts(LoginVO user, Long appId, String keyword, String filters, String createdFrom,
            String createdTo) throws Exception {
        Map<String, Object> mine = mine(user, appId);
        List<WorksColumnVO> columns = columns(user, appId);
        String stored = worksDAO.selectChartSettings(mine);
        List<WorksChartVO> charts = new ArrayList<>();
        for (WorksChartVO chart : stored == null ? defaults(columns) : WorksJson.readCharts(stored)) {
            // 저장한 뒤 지워진 컬럼의 차트는 보여 주지 않는다.
            if (fits(columns, chart)) {
                charts.add(chart);
            }
        }
        Map<String, Object> search = WorksRowSearch.params(user.getTenantId(), appId, columns, keyword, filters,
                createdFrom, createdTo);
        for (WorksChartVO chart : charts) {
            chart.setData(data(user, column(columns, chart.getGroupColumnId()), chart, search));
        }
        return new WorksChartResultVO(stored != null, charts);
    }

    @Override
    public void saveCharts(LoginVO user, Long appId, List<WorksChartVO> charts) throws Exception {
        Map<String, Object> params = mine(user, appId);
        if (charts == null || charts.size() > MAX_CHARTS) {
            throw badRequest("차트는 " + MAX_CHARTS + "개까지 만들 수 있습니다.");
        }
        List<WorksColumnVO> columns = columns(user, appId);
        for (WorksChartVO chart : charts) {
            if (chart == null || !fits(columns, chart)) {
                throw badRequest("차트 설정을 확인해 주세요.");
            }
            chart.setData(null);
            if ("COUNT".equals(chart.getMeasure())) {
                chart.setSumColumnId(null);
            }
        }
        params.put("chartsJson", WorksJson.write(charts));
        worksDAO.upsertChartSettings(params);
    }

    @Override
    public void resetCharts(LoginVO user, Long appId) throws Exception {
        worksDAO.deleteChartSettings(mine(user, appId));
    }

    private Map<String, Object> mine(LoginVO user, Long appId) throws Exception {
        menuAccess.requireMenuPermission(user);
        WorkspaceUserVO me = menuAccess.requireUser(user);
        accessService.requireAppLevel(user, me, appId, WorkspaceAccessService.LEVEL_READ, "");
        Map<String, Object> params = tenant(user);
        params.put("appId", appId);
        params.put("userId", me.getUserId());
        return params;
    }

    /** 첫 선택 컬럼 건수, 월별, 부서별, 둘째 선택 컬럼 중 만들 수 있는 것. */
    private List<WorksChartVO> defaults(List<WorksColumnVO> columns) {
        WorksColumnVO number = first(columns, "NUMBER", 0);
        List<WorksChartVO> charts = new ArrayList<>();
        add(charts, first(columns, "SELECT", 0), null, "DONUT");
        add(charts, first(columns, "DATE", 0), number, "COLUMN");
        add(charts, first(columns, "DEPARTMENT", 0), number, "BAR");
        add(charts, first(columns, "SELECT", 1), number, "BAR");
        return charts;
    }

    private void add(List<WorksChartVO> charts, WorksColumnVO group, WorksColumnVO sum, String type) {
        if (group == null) {
            return;
        }
        WorksChartVO chart = new WorksChartVO();
        chart.setGroupColumnId(group.getColumnId());
        chart.setMeasure(sum == null ? "COUNT" : "SUM");
        chart.setSumColumnId(sum == null ? null : sum.getColumnId());
        chart.setType(type);
        charts.add(chart);
    }

    private WorksColumnVO first(List<WorksColumnVO> columns, String type, int skip) {
        int seen = 0;
        for (WorksColumnVO column : columns) {
            if (type.equals(column.getType()) && seen++ == skip) {
                return column;
            }
        }
        return null;
    }

    private boolean fits(List<WorksColumnVO> columns, WorksChartVO chart) {
        WorksColumnVO group = column(columns, chart.getGroupColumnId());
        if (group == null || "NUMBER".equals(group.getType()) || !TYPES.contains(chart.getType())) {
            return false;
        }
        if ("COUNT".equals(chart.getMeasure())) {
            return true;
        }
        WorksColumnVO sum = column(columns, chart.getSumColumnId());
        return "SUM".equals(chart.getMeasure()) && sum != null && "NUMBER".equals(sum.getType());
    }

    private WorksColumnVO column(List<WorksColumnVO> columns, Long columnId) {
        for (WorksColumnVO column : columns) {
            if (column.getColumnId().equals(columnId)) {
                return column;
            }
        }
        return null;
    }

    private List<WorksChartPointVO> data(LoginVO user, WorksColumnVO group, WorksChartVO chart,
            Map<String, Object> search) throws Exception {
        boolean monthly = "DATE".equals(group.getType());
        Map<String, Object> params = new HashMap<>(search);
        params.put("groupKey", "c" + group.getColumnId());
        params.put("sumKey", "SUM".equals(chart.getMeasure()) ? "c" + chart.getSumColumnId() : null);
        params.put("monthly", monthly);
        List<Map<String, Object>> rows = worksDAO.selectChartData(params);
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
    private Map<String, String> names(LoginVO user, WorksColumnVO group, List<Map<String, Object>> rows)
            throws Exception {
        if ("SELECT".equals(group.getType())) {
            Map<String, String> names = new HashMap<>();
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
        Map<String, String> names = new HashMap<>();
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

    private Map<String, Object> tenant(LoginVO user) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        return params;
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
