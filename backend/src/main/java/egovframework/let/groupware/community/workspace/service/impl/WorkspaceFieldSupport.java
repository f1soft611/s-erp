package egovframework.let.groupware.community.workspace.service.impl;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.groupware.community.works.domain.model.WorksColumnVO;
import egovframework.let.groupware.community.works.domain.model.WorksOptionVO;
import egovframework.let.groupware.community.works.domain.repository.WorksDAO;
import egovframework.let.groupware.community.works.service.impl.WorksJson;
import egovframework.let.groupware.community.works.domain.model.WorksImportRowVO;
import egovframework.let.groupware.community.works.service.impl.WorksImportValues;
import egovframework.let.groupware.community.works.service.impl.WorksRowFilters;
import egovframework.let.groupware.community.works.service.impl.WorksValueValidator;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceFieldGroupVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceFieldVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceRoomSaveRequestVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceColumnVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostSaveRequestVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;

/** 방 항목의 설정 검증·저장과 글의 항목 값 처리. 값 형식은 업무 표와 같은 검증기를 쓴다. */
@Component
public class WorkspaceFieldSupport {

    private static final int MAX_FIELDS = 30;
    private static final int MAX_TITLE = 200;
    private static final int MAX_IMPORT_ERRORS = 10;
    private static final String KEY_PREFIX = "f";
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);
    private static final Set<String> TYPES =
            new HashSet<>(Arrays.asList("TEXT", "NUMBER", "PROGRESS", "DATE", "SELECT", "USER", "DEPARTMENT"));
    private static final Set<String> RESERVED = new HashSet<>(Arrays.asList("제목", "상태", "작성자", "작성일시"));

    private final WorkspaceDAO workspaceDAO;
    private final WorksDAO worksDAO;

    public WorkspaceFieldSupport(WorkspaceDAO workspaceDAO, WorksDAO worksDAO) {
        this.workspaceDAO = workspaceDAO;
        this.worksDAO = worksDAO;
    }

    List<WorkspaceFieldVO> load(Long tenantId, Long roomId) throws Exception {
        Map<String, Object> params = tenant(tenantId);
        params.put("roomId", roomId);
        List<WorkspaceFieldVO> fields = workspaceDAO.selectFields(params);
        if (fields == null) {
            return new ArrayList<>();
        }
        for (WorkspaceFieldVO field : fields) {
            if (field.getOptionsJson() != null) {
                field.setOptions(WorksJson.readOptions(field.getOptionsJson()));
            }
        }
        return fields;
    }

    /** fields 가 null 이면 항목을 바꾸지 않는 요청이다. */
    void validateDefinitions(WorkspaceRoomSaveRequestVO request) {
        List<WorkspaceFieldVO> fields = request.getFields();
        if (fields == null) {
            return;
        }
        if (fields.size() > MAX_FIELDS) {
            throw badRequest("항목은 30개까지 만들 수 있습니다.");
        }
        Set<String> names = new HashSet<>();
        for (WorkspaceFieldVO field : fields) {
            String name = field.getName() == null ? "" : field.getName().trim();
            if (name.isEmpty() || name.length() > 50) {
                throw badRequest("항목 이름은 1~50자로 입력하세요.");
            }
            if (RESERVED.contains(name)) {
                throw badRequest(name + "는 기본 항목 이름입니다.");
            }
            if (!names.add(name)) {
                throw badRequest("항목 이름이 중복되었습니다: " + name);
            }
            if (!TYPES.contains(field.getType())) {
                throw badRequest("항목 종류를 확인해 주세요.");
            }
            validateOptions(field);
        }
        for (WorkspaceFieldVO field : fields) {
            Integer from = field.getAutoFromIndex();
            if (from != null && (!"DEPARTMENT".equals(field.getType()) || from < 0 || from >= fields.size()
                    || !"USER".equals(fields.get(from).getType()))) {
                throw badRequest("자동 입력 기준은 사용자 항목만 지정할 수 있습니다.");
            }
        }
        requireType(fields, request.getAssigneeFieldIndex(), "USER", "담당자는 사용자 항목만 지정할 수 있습니다.");
        requireType(fields, request.getStartFieldIndex(), "DATE", "시작일은 날짜 항목만 지정할 수 있습니다.");
        requireType(fields, request.getEndFieldIndex(), "DATE", "종료일은 날짜 항목만 지정할 수 있습니다.");
        // 간트 막대는 진행률 항목이나, 예전부터 지정해 둔 숫자 항목을 쓴다.
        Integer progress = request.getProgressFieldIndex();
        boolean number = progress != null && progress >= 0 && progress < fields.size() && "NUMBER".equals(fields.get(progress).getType());
        if (!number) {
            requireType(fields, progress, "PROGRESS", "진행률은 진행률·숫자 항목만 지정할 수 있습니다.");
        }
    }

    /** 항목과 담당자·기간·진행률 지정을 저장한다. actor 에는 tenantId 가 있어야 한다. */
    void save(Map<String, Object> actor, Long roomId, WorkspaceRoomSaveRequestVO request) throws Exception {
        List<WorkspaceFieldVO> requested = request.getFields();
        if (requested == null) {
            return;
        }
        Long tenantId = (Long) actor.get("tenantId");
        Map<Long, WorkspaceFieldVO> existing = new LinkedHashMap<>();
        for (WorkspaceFieldVO field : load(tenantId, roomId)) {
            existing.put(field.getFieldId(), field);
        }
        List<Long> ids = new ArrayList<>();
        for (int i = 0; i < requested.size(); i++) {
            WorkspaceFieldVO field = requested.get(i);
            Map<String, Object> params = new HashMap<>(actor);
            params.put("roomId", roomId);
            params.put("name", field.getName().trim());
            params.put("type", field.getType());
            params.put("requiredYn", field.isRequired() ? "Y" : "N");
            params.put("bulkEditYn", field.isBulkEdit() ? "Y" : "N");
            params.put("optionsJson", WorksJson.write(field.getOptions()));
            params.put("sortOrder", i);
            Long fieldId = field.getFieldId();
            if (fieldId == null) {
                fieldId = workspaceDAO.insertField(params);
            } else {
                WorkspaceFieldVO before = existing.get(fieldId);
                if (before == null) {
                    throw badRequest("항목을 확인해 주세요.");
                }
                requireCompatible(tenantId, roomId, before, field);
                params.put("fieldId", fieldId);
                workspaceDAO.updateField(params);
            }
            ids.add(fieldId);
        }
        for (int i = 0; i < requested.size(); i++) {
            Integer from = requested.get(i).getAutoFromIndex();
            Map<String, Object> params = tenant(tenantId);
            params.put("roomId", roomId);
            params.put("fieldId", ids.get(i));
            params.put("autoFromFieldId", from == null ? null : ids.get(from));
            workspaceDAO.updateFieldAutoFrom(params);
        }
        for (Long fieldId : existing.keySet()) {
            if (!ids.contains(fieldId)) {
                Map<String, Object> params = new HashMap<>(actor);
                params.put("roomId", roomId);
                params.put("fieldId", fieldId);
                workspaceDAO.softDeleteField(params);
            }
        }
        Map<String, Object> designations = tenant(tenantId);
        designations.put("roomId", roomId);
        designations.put("assigneeFieldId", at(ids, request.getAssigneeFieldIndex()));
        designations.put("startFieldId", at(ids, request.getStartFieldIndex()));
        designations.put("endFieldId", at(ids, request.getEndFieldIndex()));
        designations.put("progressFieldId", at(ids, request.getProgressFieldIndex()));
        workspaceDAO.updateRoomDesignations(designations);
    }

    /**
     * 저장할 값 전체를 돌려준다. stored 가 null 이면 새 글(모든 필수 항목 확인),
     * 아니면 보낸 항목만 바꾸고 나머지는 저장된 값을 둔다.
     */
    Map<String, Object> merge(Long tenantId, List<WorkspaceFieldVO> fields, Long progressFieldId,
            Map<String, Object> stored, Map<String, Object> sent) throws Exception {
        Map<String, Object> checked = WorksValueValidator.validate(KEY_PREFIX, columns(fields), sent, stored != null);
        for (WorkspaceFieldVO field : fields) {
            Object value = checked.get(KEY_PREFIX + field.getFieldId());
            if (value == null) {
                continue;
            }
            if (field.getFieldId().equals(progressFieldId) && value instanceof BigDecimal
                    && (((BigDecimal) value).signum() < 0 || ((BigDecimal) value).compareTo(HUNDRED) > 0)) {
                throw badRequest(field.getName() + ": 0~100 사이로 입력하세요.");
            }
        }
        requireSameTenant(tenantId, fields, checked, "USER");
        requireSameTenant(tenantId, fields, checked, "DEPARTMENT");
        Map<String, Object> result = stored == null ? new LinkedHashMap<String, Object>() : new LinkedHashMap<>(stored);
        result.putAll(checked);
        return result;
    }

    /** 사용자·부서 항목의 표시 이름. 키는 값과 같은 "f<항목ID>". */
    Map<String, String> labels(Long tenantId, List<WorkspaceFieldVO> fields, Map<String, Object> values) throws Exception {
        Map<String, String> result = new LinkedHashMap<>();
        Map<Long, String> users = names(tenantId, ids(fields, values, "USER"), true);
        Map<Long, String> departments = names(tenantId, ids(fields, values, "DEPARTMENT"), false);
        for (WorkspaceFieldVO field : fields) {
            String key = KEY_PREFIX + field.getFieldId();
            Object value = values.get(key);
            if (!(value instanceof Number)) {
                continue;
            }
            Map<Long, String> names = "USER".equals(field.getType()) ? users
                    : "DEPARTMENT".equals(field.getType()) ? departments : null;
            if (names != null && names.get(((Number) value).longValue()) != null) {
                result.put(key, names.get(((Number) value).longValue()));
            }
        }
        return result;
    }

    /** 이력에 남길 "항목 이름: 화면에 보이는 값". */
    Map<String, Object> display(Long tenantId, List<WorkspaceFieldVO> fields, Map<String, Object> values) throws Exception {
        Map<String, String> labels = labels(tenantId, fields, values);
        Map<String, Object> result = new LinkedHashMap<>();
        for (WorkspaceFieldVO field : fields) {
            String key = KEY_PREFIX + field.getFieldId();
            Object value = labels.containsKey(key) ? labels.get(key) : values.get(key);
            if (value != null && "SELECT".equals(field.getType())) {
                for (WorksOptionVO option : field.getOptions()) {
                    if (option.getId().equals(value)) {
                        value = option.getName();
                        break;
                    }
                }
            }
            result.put(field.getName(), value);
        }
        return result;
    }

    /** 항목 값별 칸. 선택은 선택지 순서(0건 포함), 사용자·부서는 글이 있는 값만 이름순. 마지막은 미지정. */
    List<WorkspaceFieldGroupVO> groups(Long tenantId, Long roomId, WorkspaceFieldVO field) throws Exception {
        String type = field.getType();
        if (!"SELECT".equals(type) && !"USER".equals(type) && !"DEPARTMENT".equals(type)) {
            throw badRequest("묶을 수 없는 항목입니다.");
        }
        Map<String, Object> params = tenant(tenantId);
        params.put("roomId", roomId);
        params.put("key", KEY_PREFIX + field.getFieldId());
        Map<String, Long> counts = new LinkedHashMap<>();
        List<Map<String, Object>> rows = workspaceDAO.countPostsByValue(params);
        if (rows != null) {
            for (Map<String, Object> row : rows) {
                counts.put(String.valueOf(row.get("value")), ((Number) row.get("totalCount")).longValue());
            }
        }
        List<WorkspaceFieldGroupVO> groups = new ArrayList<>();
        if ("SELECT".equals(type)) {
            for (WorksOptionVO option : field.getOptions()) {
                groups.add(group(option.getId(), option.getName(), null, counts.get(option.getId())));
            }
        } else {
            groups.addAll(namedGroups(tenantId, type, counts));
        }
        groups.add(group("", "미지정", null, counts.get("")));
        return groups;
    }

    private List<WorkspaceFieldGroupVO> namedGroups(Long tenantId, String type, Map<String, Long> counts) throws Exception {
        List<Long> ids = new ArrayList<>();
        for (String value : counts.keySet()) {
            Long id = toId(value);
            if (id != null) {
                ids.add(id);
            }
        }
        List<WorkspaceFieldGroupVO> groups = new ArrayList<>();
        if (ids.isEmpty()) {
            return groups;
        }
        Map<String, Object> params = tenant(tenantId);
        params.put("ids", ids);
        List<Map<String, Object>> found = "USER".equals(type)
                ? workspaceDAO.selectGroupUsers(params) : worksDAO.selectDepartmentNames(params);
        Map<Long, Map<String, Object>> byId = new HashMap<>();
        if (found != null) {
            for (Map<String, Object> row : found) {
                byId.put(((Number) row.get("id")).longValue(), row);
            }
        }
        for (Long id : ids) {
            Map<String, Object> row = byId.get(id);
            groups.add(group(String.valueOf(id), row == null ? "(알 수 없음)" : String.valueOf(row.get("name")),
                    row == null ? null : (String) row.get("profileImage"), counts.get(String.valueOf(id))));
        }
        Collections.sort(groups, new Comparator<WorkspaceFieldGroupVO>() {
            @Override
            public int compare(WorkspaceFieldGroupVO a, WorkspaceFieldGroupVO b) {
                return a.getLabel().compareTo(b.getLabel());
            }
        });
        return groups;
    }

    /** 사용자 항목만 바꿀 때(칸 이동) 자동 입력 부서도 따른다. 함께 보낸 부서 값은 그대로 둔다. */
    void fillDepartments(Long tenantId, List<WorkspaceFieldVO> fields, Map<String, Object> sent) throws Exception {
        Long firstUser = null;
        for (WorkspaceFieldVO field : fields) {
            if ("USER".equals(field.getType())) {
                firstUser = field.getFieldId();
                break;
            }
        }
        for (WorkspaceFieldVO field : fields) {
            if (!"DEPARTMENT".equals(field.getType()) || sent.containsKey(KEY_PREFIX + field.getFieldId())) {
                continue;
            }
            Long source = field.getAutoFromFieldId() == null ? firstUser : field.getAutoFromFieldId();
            if (source == null || !sent.containsKey(KEY_PREFIX + source)) {
                continue;
            }
            Long userId = toId(sent.get(KEY_PREFIX + source));
            Long departmentId = null;
            if (userId != null) {
                Map<String, Object> params = tenant(tenantId);
                params.put("userId", userId);
                departmentId = workspaceDAO.selectUserDepartmentId(params);
            }
            sent.put(KEY_PREFIX + field.getFieldId(), departmentId);
        }
    }

    private static Long toId(Object value) {
        try {
            return value == null ? null : Long.valueOf(String.valueOf(value));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static WorkspaceFieldGroupVO group(String value, String label, String profileImage, Long count) {
        WorkspaceFieldGroupVO group = new WorkspaceFieldGroupVO();
        group.setValue(value);
        group.setLabel(label);
        group.setProfileImage(profileImage);
        group.setTotalCount(count == null ? 0L : count);
        return group;
    }

    private void validateOptions(WorkspaceFieldVO field) {
        if (!"SELECT".equals(field.getType())) {
            field.setOptions(new ArrayList<WorksOptionVO>());
            return;
        }
        if (field.getOptions() == null || field.getOptions().isEmpty()) {
            throw badRequest("선택 항목을 1개 이상 입력하세요.");
        }
        Set<String> ids = new HashSet<>();
        Set<String> labels = new HashSet<>();
        for (WorksOptionVO option : field.getOptions()) {
            if (!StringUtils.hasText(option.getId()) || !StringUtils.hasText(option.getName())
                    || !ids.add(option.getId()) || !labels.add(option.getName().trim())) {
                throw badRequest("선택 항목을 확인해 주세요.");
            }
        }
    }

    private static boolean isNumeric(String type) {
        return "NUMBER".equals(type) || "PROGRESS".equals(type);
    }

    private void requireType(List<WorkspaceFieldVO> fields, Integer index, String type, String message) {
        if (index != null && (index < 0 || index >= fields.size() || !type.equals(fields.get(index).getType()))) {
            throw badRequest(message);
        }
    }

    /** 값이 있는 항목의 종류 변경과, 사용 중인 선택 항목 삭제를 막는다. */
    private void requireCompatible(Long tenantId, Long roomId, WorkspaceFieldVO before, WorkspaceFieldVO after)
            throws Exception {
        Map<String, Object> params = tenant(tenantId);
        params.put("roomId", roomId);
        params.put("key", KEY_PREFIX + before.getFieldId());
        // 숫자와 진행률은 저장 모양이 같아 값이 있어도 바꿀 수 있다.
        boolean numeric = isNumeric(before.getType()) && isNumeric(after.getType());
        if (!numeric && !before.getType().equals(after.getType())) {
            if (workspaceDAO.countPostsWithValue(params) > 0) {
                throw badRequest("값이 있는 항목은 종류를 바꿀 수 없습니다.");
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
                if (workspaceDAO.countPostsWithValue(usage) > 0) {
                    throw badRequest("사용 중인 선택 항목은 삭제할 수 없습니다.");
                }
            }
        }
    }

    /** 표 보기의 항목별 검색 조건. 그 방의 사용 중인 항목만 받는다. */
    public List<Map<String, Object>> filters(Long tenantId, Long roomId, String json) throws Exception {
        return WorksRowFilters.parse(columns(load(tenantId, roomId)), json, KEY_PREFIX);
    }

    /**
     * 엑셀 행을 새 글 요청으로 바꾼다. 열 이름은 제목·상태·항목 이름이다. 틀린 행은 모두 모아 알린다.
     */
    List<WorkspacePostSaveRequestVO> importPosts(Long tenantId, Long roomId, List<WorkspaceColumnVO> statuses,
            List<WorksImportRowVO> rows) throws Exception {
        List<WorkspaceFieldVO> fields = load(tenantId, roomId);
        List<WorksColumnVO> columns = columns(fields);
        Set<String> headers = new HashSet<>(Arrays.asList("제목"));
        if (!statuses.isEmpty()) {
            headers.add("상태");
        }
        for (WorksColumnVO column : columns) {
            headers.add(column.getName());
        }
        for (WorksImportRowVO row : rows) {
            for (String header : row.getValues().keySet()) {
                if (!headers.contains(header)) {
                    throw badRequest("방에 없는 열입니다: " + header);
                }
            }
        }
        List<Map<String, Object>> users = worksDAO.selectImportUsers(tenant(tenantId));
        List<Map<String, Object>> departments = worksDAO.selectImportDepartments(tenant(tenantId));
        List<WorkspacePostSaveRequestVO> requests = new ArrayList<>();
        List<String> errors = new ArrayList<>();
        for (WorksImportRowVO row : rows) {
            try {
                WorkspacePostSaveRequestVO request = new WorkspacePostSaveRequestVO();
                String title = text(row, "제목");
                if (title.isEmpty() || title.length() > MAX_TITLE) {
                    throw badRequest(title.isEmpty() ? "제목을 입력해 주세요." : "제목은 200자까지입니다.");
                }
                request.setTitle(title);
                String status = text(row, "상태");
                if (!status.isEmpty()) {
                    request.setColumnId(statusId(statuses, status));
                }
                request.setValues(WorksImportValues.convert(columns, row, users, departments, KEY_PREFIX));
                merge(tenantId, fields, null, null, request.getValues());
                requests.add(request);
            } catch (ResponseStatusException e) {
                errors.add(row.getRowNumber() + "행 " + e.getReason());
            }
        }
        if (!errors.isEmpty()) {
            String shown = String.join("\n", errors.subList(0, Math.min(errors.size(), MAX_IMPORT_ERRORS)));
            throw badRequest(errors.size() > MAX_IMPORT_ERRORS
                    ? shown + "\n외 " + (errors.size() - MAX_IMPORT_ERRORS) + "건" : shown);
        }
        return requests;
    }

    private static String text(WorksImportRowVO row, String header) {
        String value = row.getValues().get(header);
        return value == null ? "" : value.trim();
    }

    private static Long statusId(List<WorkspaceColumnVO> statuses, String name) {
        for (WorkspaceColumnVO status : statuses) {
            if (status.getName().equals(name)) {
                return status.getColumnId();
            }
        }
        throw badRequest("상태를 찾을 수 없습니다: " + name);
    }

    private static List<WorksColumnVO> columns(List<WorkspaceFieldVO> fields) {
        List<WorksColumnVO> columns = new ArrayList<>();
        for (WorkspaceFieldVO field : fields) {
            WorksColumnVO column = new WorksColumnVO();
            column.setColumnId(field.getFieldId());
            column.setName(field.getName());
            column.setType(field.getType());
            column.setRequired(field.isRequired());
            column.setOptions(field.getOptions());
            column.setAutoFromColumnId(field.getAutoFromFieldId());
            columns.add(column);
        }
        return columns;
    }

    private Set<Long> ids(List<WorkspaceFieldVO> fields, Map<String, Object> values, String type) {
        Set<Long> ids = new LinkedHashSet<>();
        for (WorkspaceFieldVO field : fields) {
            Object value = values.get(KEY_PREFIX + field.getFieldId());
            if (type.equals(field.getType()) && value instanceof Number) {
                ids.add(((Number) value).longValue());
            }
        }
        return ids;
    }

    private void requireSameTenant(Long tenantId, List<WorkspaceFieldVO> fields, Map<String, Object> values, String type)
            throws Exception {
        Set<Long> ids = ids(fields, values, type);
        if (ids.isEmpty()) {
            return;
        }
        Map<String, Object> params = tenant(tenantId);
        params.put("ids", new ArrayList<>(ids));
        List<Long> found = "USER".equals(type)
                ? workspaceDAO.selectExistingUserIds(params) : workspaceDAO.selectExistingDepartmentIds(params);
        if (found == null || new HashSet<>(found).size() != ids.size()) {
            throw badRequest("사용자·부서를 확인해 주세요.");
        }
    }

    private Map<Long, String> names(Long tenantId, Set<Long> ids, boolean users) throws Exception {
        Map<Long, String> names = new HashMap<>();
        if (ids.isEmpty() || worksDAO == null) {
            return names;
        }
        Map<String, Object> params = tenant(tenantId);
        params.put("ids", new ArrayList<>(ids));
        List<Map<String, Object>> found = users ? worksDAO.selectUserNames(params) : worksDAO.selectDepartmentNames(params);
        if (found != null) {
            for (Map<String, Object> row : found) {
                names.put(((Number) row.get("id")).longValue(), String.valueOf(row.get("name")));
            }
        }
        return names;
    }

    private static Long at(List<Long> ids, Integer index) {
        return index == null ? null : ids.get(index);
    }

    private static Map<String, Object> tenant(Long tenantId) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        return params;
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
