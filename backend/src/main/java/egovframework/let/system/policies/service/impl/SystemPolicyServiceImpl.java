package egovframework.let.system.policies.service.impl;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.format.ResolverStyle;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.TextNode;

import egovframework.let.system.policies.domain.model.LoginLockPolicyVO;
import egovframework.let.system.policies.domain.model.SystemPolicyHistoryVO;
import egovframework.let.system.policies.domain.model.SystemPolicyOptionVO;
import egovframework.let.system.policies.domain.model.SystemPolicySaveRequestVO;
import egovframework.let.system.policies.domain.model.SystemPolicyTenantValueVO;
import egovframework.let.system.policies.domain.model.SystemPolicyUserVO;
import egovframework.let.system.policies.domain.model.SystemPolicyVO;
import egovframework.let.system.policies.domain.repository.SystemPolicyDAO;
import egovframework.let.system.policies.service.SystemPolicyService;

/**
 * 현재 테넌트 시스템 정책 관리 서비스 구현
 * @author S-ERP
 * @since 2026.11.05
 * @version 1.0
 */
@Service("systemPolicyService")
public class SystemPolicyServiceImpl extends EgovAbstractServiceImpl implements SystemPolicyService {

    static final String DELIVERY_PLAN_MODE = "DELIVERY_PLAN_MODE";
    static final String OVER_DELIVERY_POLICY = "OVER_DELIVERY_POLICY";

    static final String GRID_DECIMAL_PREFIX = "GRID_DECIMAL_";
    static final String STATEMENT_ISSUE_MODE = "STATEMENT_ISSUE_MODE";
    static final String LOGIN_LOCK_ENABLED = "LOGIN_LOCK_ENABLED";
    static final String LOGIN_LOCK_MAX_ATTEMPTS = "LOGIN_LOCK_MAX_ATTEMPTS";
    static final String PROFILE_PHOTO_EDIT_MODE = "PROFILE_PHOTO_EDIT_MODE";
    /** WMS(창고 Location) 사용 여부. BOOLEAN. 사양서 20261204_014 5절 */
    static final String WAREHOUSE_MANAGE_LOCATION = "WAREHOUSE_MANAGE_LOCATION";
    static final String STOCK_CLOSING_TYPE = "STOCK_CLOSING_TYPE";
    private static final String ACCOUNT_SECURITY_CATEGORY = "계정·보안";
    private static final int MAX_GRID_DECIMALS = 6;
    private static final Set<String> GRID_ZERO_MODES =
            Collections.unmodifiableSet(new HashSet<String>(Arrays.asList("FIXED", "AUTO")));
    private static final Set<String> GRID_ROUNDING_MODES =
            Collections.unmodifiableSet(new HashSet<String>(Arrays.asList("HALF_UP", "UP", "DOWN")));
    private static final List<String> GRID_NUMERIC_TYPES = Arrays.asList("number", "decimal", "currency");
    /** 재고관리 소수점 정책 모듈 코드(GRID_DECIMAL_STOCK). */
    private static final String STOCK_DECIMAL_MODULE = "STOCK";
    /** 재고를 움직이는 업무 모듈과 안내 메시지용 이름. 재고 수량 자릿수는 이 모듈들의 수량 자릿수 이상이어야 한다. */
    private static final Map<String, String> STOCK_LINKED_MODULES = stockLinkedModules();

    private static final Set<String> BUILT_IN_CODES =
            Collections.unmodifiableSet(new HashSet<String>(Arrays.asList(DELIVERY_PLAN_MODE, OVER_DELIVERY_POLICY)));
    private static final Set<String> VALUE_TYPES = Collections.unmodifiableSet(new HashSet<String>(
            Arrays.asList("BOOLEAN", "NUMBER", "SELECT", "TEXT", "DATE", "USER_LIST")));
    private static final Pattern CODE_PATTERN = Pattern.compile("^[A-Z0-9_]{2,80}$");
    private static final DateTimeFormatter DATE_FORMAT =
            DateTimeFormatter.ofPattern("uuuu-MM-dd").withResolverStyle(ResolverStyle.STRICT);
    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final TypeReference<List<SystemPolicyOptionVO>> OPTION_LIST = new TypeReference<List<SystemPolicyOptionVO>>() {
    };

    private static final int MAX_NAME = 100;
    private static final int MAX_CATEGORY = 80;
    private static final int MAX_DESCRIPTION = 1000;
    private static final int MAX_TEXT = 2000;
    private static final int MAX_OPTIONS = 50;
    private static final int MAX_OPTION_TEXT = 100;
    private static final int MAX_UNIT = 30;
    private static final int MAX_USERS = 100;
    private static final int MAX_KEYWORD = 100;

    private final SystemPolicyDAO systemPolicyDAO;

    public SystemPolicyServiceImpl(SystemPolicyDAO systemPolicyDAO) {
        this.systemPolicyDAO = systemPolicyDAO;
    }

    @Override
    public List<SystemPolicyVO> listPolicies(Long tenantId, boolean platformAdmin) throws Exception {
        ensureAccountSecurityPolicies(tenantId);
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("excludePlatformOnly", !platformAdmin);
        List<SystemPolicyVO> policies = systemPolicyDAO.selectPolicyList(params);
        if (policies == null) {
            return Collections.emptyList();
        }
        List<SystemPolicyVO> visible = new ArrayList<SystemPolicyVO>();
        for (SystemPolicyVO policy : policies) {
            if (!platformAdmin && isPlatformOnly(policy)) {
                continue;
            }
            hydrate(policy);
            visible.add(withVisibility(policy, platformAdmin));
        }
        return visible;
    }

    @Override
    public String getStatementIssueMode(Long tenantId) throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("policyCode", STATEMENT_ISSUE_MODE);
        String json = systemPolicyDAO.selectPolicyValueByCode(params);
        if (json == null) {
            return "MANUAL";
        }
        try {
            return "AUTO".equals(MAPPER.readTree(json).asText()) ? "AUTO" : "MANUAL";
        } catch (Exception ex) {
            return "MANUAL";
        }
    }

    @Override
    public LoginLockPolicyVO getLoginLockPolicy(Long tenantId) throws Exception {
        JsonNode enabled = readPolicyValue(tenantId, LOGIN_LOCK_ENABLED);
        if (enabled == null || !enabled.isBoolean() || !enabled.booleanValue()) {
            return LoginLockPolicyVO.disabled();
        }
        int maxAttempts = LoginLockPolicyVO.DEFAULT_MAX_ATTEMPTS;
        JsonNode limit = readPolicyValue(tenantId, LOGIN_LOCK_MAX_ATTEMPTS);
        if (limit != null && limit.isIntegralNumber()) {
            int candidate = limit.intValue();
            if (candidate >= LoginLockPolicyVO.MIN_MAX_ATTEMPTS && candidate <= LoginLockPolicyVO.MAX_MAX_ATTEMPTS) {
                maxAttempts = candidate;
            }
        }
        return new LoginLockPolicyVO(true, maxAttempts);
    }

    @Override
    public String getProfilePhotoEditMode(Long tenantId) throws Exception {
        JsonNode mode = readPolicyValue(tenantId, PROFILE_PHOTO_EDIT_MODE);
        return mode != null && mode.isTextual() && "ADMIN_ONLY".equals(mode.textValue()) ? "ADMIN_ONLY" : "SELF";
    }

    @Override
    public boolean isWarehouseLocationEnabled(Long tenantId) throws Exception {
        return isTrue(readPolicyValue(tenantId, WAREHOUSE_MANAGE_LOCATION));
    }

    @Override
    public String getStockClosingType(Long tenantId) throws Exception {
        JsonNode type = readPolicyValue(tenantId, STOCK_CLOSING_TYPE);
        String value = type != null && type.isTextual() ? type.textValue() : "";
        return "day".equals(value) || "year".equals(value) ? value : "month";
    }

    private static boolean isTrue(JsonNode value) {
        return value != null && value.isBoolean() && value.booleanValue();
    }

    /**
     * WMS 사용(true)을 해제하거나 정책을 삭제할 때, Location이 지정된 현재고가 있으면 막는다.
     * 현재고만 보고 판단하며 수불 이력·미사용 Location은 보지 않는다(사양서 20261204_014 5.2).
     */
    private void requireWmsReleasable(Long tenantId, SystemPolicyVO current, JsonNode newValue) throws Exception {
        if (!WAREHOUSE_MANAGE_LOCATION.equals(current.getPolicyCode()) || !isTrue(current.getValue())
                || isTrue(newValue)) {
            return;
        }
        if (systemPolicyDAO.existsLocationStock(tenantId)) {
            throw conflict("Location이 지정된 재고가 있어 WMS 사용을 해제할 수 없습니다.");
        }
    }

    /** 저장된 정책 값을 JSON으로 읽는다. 행이 없거나 JSON이 아니면 null. */
    private JsonNode readPolicyValue(Long tenantId, String policyCode) throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("policyCode", policyCode);
        String json = systemPolicyDAO.selectPolicyValueByCode(params);
        if (json == null) {
            return null;
        }
        try {
            return MAPPER.readTree(json);
        } catch (Exception ex) {
            return null;
        }
    }

    /**
     * 계정 보안 정책 3종이 없는 테넌트(SQL로 새로 만든 테넌트 등)에 기본값으로 만든다.
     * 정책관리 화면을 열 때 실행되며 동시에 다른 요청이 만들었으면(중복 키) 무시한다.
     */
    private void ensureAccountSecurityPolicies(Long tenantId) throws Exception {
        createDefaultIfMissing(tenantId, LOGIN_LOCK_ENABLED, "로그인 실패 잠금 사용",
                "사용하면 로그인에 연속 실패한 계정을 잠그고 관리자가 해제할 때까지 로그인하지 못하게 합니다. 기본은 미사용입니다.",
                "BOOLEAN", "false", "[]", null, null, "");
        createDefaultIfMissing(tenantId, LOGIN_LOCK_MAX_ATTEMPTS, "로그인 실패 잠금 기준 횟수",
                "로그인 실패가 이 횟수에 도달하면 계정을 잠급니다(잠금 사용 시에만 적용, 3~10회).",
                "NUMBER", "5", "[]", BigDecimal.valueOf(3), BigDecimal.valueOf(10), "회");
        createDefaultIfMissing(tenantId, PROFILE_PHOTO_EDIT_MODE, "내 정보 사진 변경",
                "내 정보 관리에서 본인이 사진을 바꿀 수 있는지(SELF), 관리자만 바꿀 수 있는지(ADMIN_ONLY) 설정합니다.",
                "SELECT", "\"SELF\"",
                "[{\"value\":\"SELF\",\"label\":\"본인 변경 허용\"},{\"value\":\"ADMIN_ONLY\",\"label\":\"관리자만 변경\"}]",
                null, null, "");
    }

    private void createDefaultIfMissing(Long tenantId, String code, String name, String description, String type,
            String valueJson, String optionsJson, BigDecimal min, BigDecimal max, String unit) throws Exception {
        Map<String, Object> codeParams = new HashMap<String, Object>();
        codeParams.put("tenantId", tenantId);
        codeParams.put("policyCode", code);
        Long existing = systemPolicyDAO.selectPolicyIdByCode(codeParams);
        if (existing != null && existing > 0) {
            return;
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("policyCode", code);
        params.put("policyName", name);
        params.put("category", ACCOUNT_SECURITY_CATEGORY);
        params.put("description", description);
        params.put("valueType", type);
        params.put("valueJson", valueJson);
        params.put("optionsJson", optionsJson);
        params.put("minValue", min);
        params.put("maxValue", max);
        params.put("unit", unit);
        params.put("platformOnlyAt", "N");
        params.put("actorId", null);
        Long policyId;
        try {
            policyId = systemPolicyDAO.insertPolicy(params);
        } catch (DuplicateKeyException ex) {
            return;
        }
        if (policyId != null) {
            insertHistory(tenantId, null, policyId, code, "CREATE", null, valueJson, null, null);
        }
    }

    @Override
    public Map<String, Map<String, Object>> getGridDecimals(Long tenantId) throws Exception {
        Map<String, Map<String, Object>> result = new LinkedHashMap<String, Map<String, Object>>();
        List<SystemPolicyVO> policies = systemPolicyDAO.selectGridDecimalPolicies(tenantId);
        if (policies == null) {
            return result;
        }
        for (SystemPolicyVO policy : policies) {
            String moduleCode = policy.getPolicyCode().substring(GRID_DECIMAL_PREFIX.length());
            try {
                JsonNode node = MAPPER.readTree(policy.getValueJson());
                if (moduleCode.isEmpty()) {
                    continue;
                }
                if (node.isObject() && node.has("number")) {
                    Map<String, Object> rules = new LinkedHashMap<String, Object>();
                    for (String type : GRID_NUMERIC_TYPES) {
                        Map<String, Object> rule = gridDecimalEntry(node.get(type));
                        if (rule == null) {
                            rules.clear();
                            break;
                        }
                        rules.put(type, rule);
                    }
                    if (!rules.isEmpty()) {
                        result.put(moduleCode, rules);
                    }
                } else {
                    Map<String, Object> entry = gridDecimalEntry(node);
                    if (entry != null) {
                        result.put(moduleCode, entry);
                    }
                }
            } catch (Exception ex) {
                // 잘못된 정책 값은 무시하고 화면 기본값을 사용한다.
            }
        }
        return result;
    }

    private static Map<String, String> stockLinkedModules() {
        Map<String, String> modules = new LinkedHashMap<String, String>();
        modules.put("MATERIALS", "구매자재");
        modules.put("SALES", "영업관리");
        modules.put("PRODUCTION", "생산관리");
        return Collections.unmodifiableMap(modules);
    }

    /**
     * 재고관리 수량(number) 자릿수는 재고를 움직이는 업무 모듈(구매자재·영업관리·생산관리)의 수량 자릿수 이상이어야 한다.
     * 재고는 업무에서 계산된 값을 그대로 받으므로, 어느 쪽을 바꾸든 재고 쪽이 더 작아지면 거부한다(양방향).
     * 재고 정책이 아직 없으면 검사하지 않는다. 단가·금액(decimal, currency)은 재고가 쓰지 않아 비교하지 않는다.
     */
    private void requireStockDecimalCompatible(Long tenantId, String code, JsonNode newValue) throws Exception {
        if (code == null || !code.startsWith(GRID_DECIMAL_PREFIX)) {
            return;
        }
        String module = code.substring(GRID_DECIMAL_PREFIX.length());
        boolean editingStock = STOCK_DECIMAL_MODULE.equals(module);
        if (!editingStock && !STOCK_LINKED_MODULES.containsKey(module)) {
            return;
        }
        Integer edited = quantityPlaces(newValue);
        if (edited == null) {
            return;
        }
        Map<String, Map<String, Object>> all = getGridDecimals(tenantId);
        if (editingStock) {
            for (Map.Entry<String, String> linked : STOCK_LINKED_MODULES.entrySet()) {
                Integer places = quantityPlaces(all.get(linked.getKey()));
                if (places != null && edited.intValue() < places.intValue()) {
                    throw badRequest("재고관리 수량 자릿수(" + edited + ")는 " + linked.getValue() + " 수량 자릿수("
                            + places + ")보다 작을 수 없습니다. 해당 업무 정책을 먼저 낮추세요.");
                }
            }
            return;
        }
        Integer stock = quantityPlaces(all.get(STOCK_DECIMAL_MODULE));
        if (stock != null && edited.intValue() > stock.intValue()) {
            throw badRequest(STOCK_LINKED_MODULES.get(module) + " 수량 자릿수(" + edited
                    + ")를 재고관리 수량 자릿수(" + stock + ")보다 크게 올릴 수 없습니다. 재고관리 정책을 먼저 올리세요.");
        }
    }

    /** 정책 값(JSON)의 수량(number) 자릿수. 유형별 객체가 아니면 단일 값을 모든 유형에 적용된 것으로 본다. */
    private static Integer quantityPlaces(JsonNode value) {
        if (value == null || value.isNull() || value.isMissingNode()) {
            return null;
        }
        JsonNode rule = value.isObject() && value.has("number") ? value.get("number") : value;
        JsonNode places = rule.isObject() ? rule.get("places") : rule;
        return places != null && places.isIntegralNumber() ? Integer.valueOf(places.intValue()) : null;
    }

    /** getGridDecimals 결과 항목(모듈 하나)의 수량(number) 자릿수. */
    private static Integer quantityPlaces(Map<String, Object> module) {
        if (module == null) {
            return null;
        }
        Object rule = module.containsKey("number") ? module.get("number") : module;
        if (rule instanceof Map) {
            rule = ((Map<?, ?>) rule).get("places");
        }
        return rule instanceof Number ? Integer.valueOf(((Number) rule).intValue()) : null;
    }

    private Map<String, Object> gridDecimalEntry(JsonNode node) {
        if (node == null) {
            return null;
        }
        JsonNode placesNode = node.isObject() ? node.get("places") : node;
        if (placesNode == null || !placesNode.isNumber()) {
            return null;
        }
        BigDecimal value = placesNode.decimalValue();
        int places = value.intValue();
        if (value.compareTo(BigDecimal.ZERO) < 0 || places > MAX_GRID_DECIMALS
                || value.compareTo(BigDecimal.valueOf(places)) != 0) {
            return null;
        }
        String zeros = node.isObject() && node.has("trailingZeros") ? node.get("trailingZeros").asText() : "FIXED";
        String rounding = node.isObject() && node.has("rounding") ? node.get("rounding").asText() : "HALF_UP";
        Map<String, Object> entry = new LinkedHashMap<String, Object>();
        entry.put("places", places);
        entry.put("trailingZeros", GRID_ZERO_MODES.contains(zeros) ? zeros : "FIXED");
        entry.put("rounding", GRID_ROUNDING_MODES.contains(rounding) ? rounding : "HALF_UP");
        return entry;
    }

    @Override
    @Transactional
    public SystemPolicyVO createPolicy(Long tenantId, Long actorId, SystemPolicySaveRequestVO request) throws Exception {
        requireRequest(request);
        String code = trim(request.getPolicyCode());
        if (!CODE_PATTERN.matcher(code).matches()) {
            throw badRequest("정책 코드는 영문 대문자, 숫자, 밑줄(_)로 2~80자여야 합니다.");
        }
        if (BUILT_IN_CODES.contains(code)) {
            throw badRequest("시스템 기본 정책 코드는 등록할 수 없습니다.");
        }
        String type = trim(request.getValueType());
        if (!VALUE_TYPES.contains(type)) {
            throw badRequest("지원하지 않는 값 유형입니다.");
        }
        Definition definition = normalizeDefinition(tenantId, type, code, request);
        requireStockDecimalCompatible(tenantId, code, definition.value);
        definition.platformOnlyAt = StringUtils.hasText(request.getPlatformOnlyAt())
                ? requireYesNo(request.getPlatformOnlyAt()) : "N";

        Map<String, Object> codeParams = new HashMap<String, Object>();
        codeParams.put("tenantId", tenantId);
        codeParams.put("policyCode", code);
        Long existingId = systemPolicyDAO.selectPolicyIdByCode(codeParams);
        if (existingId != null && existingId > 0) {
            throw conflict("이미 사용 중인 정책 코드입니다.");
        }

        Map<String, Object> params = definition.toParams(tenantId, actorId);
        params.put("policyCode", code);
        params.put("valueType", type);
        Long policyId;
        try {
            policyId = systemPolicyDAO.insertPolicy(params);
        } catch (DuplicateKeyException ex) {
            throw conflict("이미 사용 중인 정책 코드입니다.");
        }

        SystemPolicyVO snapshot = definition.toPolicy(policyId, code, type, 1, false);
        insertHistory(tenantId, actorId, policyId, code, "CREATE", null, definition.valueJson, null, snapshot);
        return reloadOrDefault(tenantId, policyId, snapshot, true);
    }

    @Override
    @Transactional
    public SystemPolicyVO updatePolicy(Long tenantId, Long actorId, Long policyId, SystemPolicySaveRequestVO request,
            boolean platformAdmin) throws Exception {
        requireRequest(request);
        if (request.getVersion() == null) {
            throw badRequest("수정 기준 버전이 필요합니다.");
        }
        SystemPolicyVO current = lockPolicy(tenantId, policyId, platformAdmin);
        if (!request.getVersion().equals(current.getVersion())) {
            throw conflict("다른 사용자가 먼저 정책을 변경했습니다. 다시 조회해 주세요.");
        }
        String platformOnlyAt = platformAdmin ? resolvePlatformOnlyAt(request, current) : current.getPlatformOnlyAt();
        if (!platformAdmin) {
            requireValueOnlyChange(request, current);
            fillDefinitionFromCurrent(request, current);
        }
        if (StringUtils.hasText(request.getPolicyCode()) && !trim(request.getPolicyCode()).equals(current.getPolicyCode())) {
            throw badRequest("정책 코드는 변경할 수 없습니다.");
        }
        if (StringUtils.hasText(request.getValueType()) && !trim(request.getValueType()).equals(current.getValueType())) {
            throw badRequest("값 유형은 변경할 수 없습니다.");
        }

        Definition definition;
        String beforeValueJson = writeJson(current.getValue());
        if (current.isSystemPolicy() && !BUILT_IN_CODES.contains(current.getPolicyCode())) {
            // 시스템 필수지만 테넌트 컬럼과 연동되지 않는 정책(소수점 관리, 영업관리 일부 등): 정의는 잠그고 값만 일반 검증으로 변경한다.
            definition = normalizeLockedSystemDefinition(tenantId, current, request);
        } else if (current.isSystemPolicy()) {
            definition = normalizeSystemDefinition(current, request);
            String newValue = definition.value.textValue();
            SystemPolicyTenantValueVO tenantValues = systemPolicyDAO.selectTenantPolicyValuesForUpdate(tenantId);
            if (tenantValues == null) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "테넌트 정보를 찾을 수 없습니다.");
            }
            boolean mode = DELIVERY_PLAN_MODE.equals(current.getPolicyCode());
            String actual = mode ? tenantValues.getDeliveryPlanMode() : tenantValues.getOverDeliveryPolicy();
            if (actual != null) {
                beforeValueJson = writeJson(TextNode.valueOf(actual));
                current.setValue(TextNode.valueOf(actual));
            }
            if (mode && !newValue.equals(actual) && systemPolicyDAO.existsDeliveryPlanHeader(tenantId)) {
                throw conflict("납품계획이 이미 존재하여 납품계획 운영모드를 변경할 수 없습니다.");
            }
            Map<String, Object> tenantParams = new HashMap<String, Object>();
            tenantParams.put("tenantId", tenantId);
            tenantParams.put("value", newValue);
            int updated = mode ? systemPolicyDAO.updateTenantDeliveryPlanMode(tenantParams)
                    : systemPolicyDAO.updateTenantOverDeliveryPolicy(tenantParams);
            if (updated != 1) {
                throw conflict("테넌트 정책 값을 변경하지 못했습니다.");
            }
        } else {
            definition = normalizeDefinition(tenantId, current.getValueType(), current.getPolicyCode(), request);
        }

        requireWmsReleasable(tenantId, current, definition.value);
        requireStockDecimalCompatible(tenantId, current.getPolicyCode(), definition.value);
        definition.platformOnlyAt = platformOnlyAt;
        Map<String, Object> params = definition.toParams(tenantId, actorId);
        params.put("policyId", current.getPolicyId());
        params.put("version", current.getVersion());
        if (systemPolicyDAO.updatePolicy(params) != 1) {
            throw conflict("다른 사용자가 먼저 정책을 변경했습니다. 다시 조회해 주세요.");
        }

        SystemPolicyVO snapshot = definition.toPolicy(current.getPolicyId(), current.getPolicyCode(),
                current.getValueType(), current.getVersion() + 1, current.isSystemPolicy());
        insertHistory(tenantId, actorId, current.getPolicyId(), current.getPolicyCode(), "UPDATE",
                beforeValueJson, definition.valueJson, current, snapshot);
        return withVisibility(reloadOrDefault(tenantId, current.getPolicyId(), snapshot, platformAdmin), platformAdmin);
    }

    @Override
    @Transactional
    public void deletePolicy(Long tenantId, Long actorId, Long policyId, Integer version) throws Exception {
        if (version == null) {
            throw badRequest("삭제 기준 버전이 필요합니다.");
        }
        SystemPolicyVO current = lockPolicy(tenantId, policyId, true);
        if (current.isSystemPolicy()) {
            throw badRequest("시스템 기본 정책은 삭제할 수 없습니다.");
        }
        if (!version.equals(current.getVersion())) {
            throw conflict("다른 사용자가 먼저 정책을 변경했습니다. 다시 조회해 주세요.");
        }
        requireWmsReleasable(tenantId, current, null);
        insertHistory(tenantId, actorId, current.getPolicyId(), current.getPolicyCode(), "DELETE",
                writeJson(current.getValue()), null, current, null);
        Map<String, Object> params = idParams(tenantId, current.getPolicyId());
        params.put("version", version);
        if (systemPolicyDAO.deletePolicy(params) != 1) {
            throw conflict("다른 사용자가 먼저 정책을 변경했습니다. 다시 조회해 주세요.");
        }
    }

    @Override
    public List<SystemPolicyHistoryVO> listHistory(Long tenantId, Long policyId, boolean platformAdmin) throws Exception {
        if (policyId == null) {
            throw badRequest("정책 ID가 필요합니다.");
        }
        List<SystemPolicyHistoryVO> histories = systemPolicyDAO.selectPolicyHistoryList(idParams(tenantId, policyId, !platformAdmin));
        if (histories == null) {
            return Collections.emptyList();
        }
        for (SystemPolicyHistoryVO history : histories) {
            history.setBeforeValue(readJson(history.getBeforeValueJson()));
            history.setAfterValue(readJson(history.getAfterValueJson()));
        }
        return histories;
    }

    @Override
    public List<SystemPolicyUserVO> searchUsers(Long tenantId, String keyword) throws Exception {
        String normalized = trim(keyword);
        if (normalized.length() > MAX_KEYWORD) {
            throw badRequest("검색어는 100자 이하여야 합니다.");
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("keyword", escapeLike(normalized));
        List<SystemPolicyUserVO> users = systemPolicyDAO.selectActiveUsers(params);
        return users == null ? Collections.<SystemPolicyUserVO>emptyList() : users;
    }

    private static boolean isPlatformOnly(SystemPolicyVO policy) {
        return policy != null && "Y".equals(policy.getPlatformOnlyAt());
    }

    /** 비플랫폼 응답에는 플랫폼 전용 구분 값을 담지 않는다. */
    private static SystemPolicyVO withVisibility(SystemPolicyVO policy, boolean platformAdmin) {
        if (policy != null && !platformAdmin) {
            policy.setPlatformOnlyAt(null);
        }
        return policy;
    }

    private static String requireYesNo(String value) {
        String trimmed = trim(value);
        if (!"Y".equals(trimmed) && !"N".equals(trimmed)) {
            throw badRequest("플랫폼 전용 여부는 Y 또는 N이어야 합니다.");
        }
        return trimmed;
    }

    /** 플랫폼 관리자 수정에서 요청에 값이 없으면 기존 값을 유지한다(N 으로 되돌리지 않는다). */
    private static String resolvePlatformOnlyAt(SystemPolicySaveRequestVO request, SystemPolicyVO current) {
        if (StringUtils.hasText(request.getPlatformOnlyAt())) {
            String requested = requireYesNo(request.getPlatformOnlyAt());
            if (current.isSystemPolicy() && "Y".equals(requested)) {
                throw badRequest("시스템 기본 정책은 플랫폼 전용으로 지정할 수 없습니다.");
            }
            return requested;
        }
        return current.getPlatformOnlyAt() == null ? "N" : current.getPlatformOnlyAt();
    }

    /** 비플랫폼 요청은 값(value)·version 만 바꿀 수 있다. 정의 필드가 현재 값과 다르면 403. */
    private void requireValueOnlyChange(SystemPolicySaveRequestVO request, SystemPolicyVO current) {
        boolean changed = differs(request.getPolicyName(), current.getPolicyName())
                || differs(request.getCategory(), current.getCategory())
                || differs(request.getDescription(), current.getDescription())
                || differs(request.getUnit(), current.getUnit())
                || differs(request.getMinValue(), current.getMinValue())
                || differs(request.getMaxValue(), current.getMaxValue())
                || (request.getOptions() != null && !sameRawOptions(request.getOptions(), current.getOptions()))
                || (StringUtils.hasText(request.getPlatformOnlyAt())
                        && !trim(request.getPlatformOnlyAt()).equals(current.getPlatformOnlyAt() == null ? "N" : current.getPlatformOnlyAt()));
        if (changed) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "플랫폼 관리자 전용 항목입니다.");
        }
    }

    private static boolean differs(String requested, String stored) {
        return requested != null && !trim(requested).equals(trim(stored));
    }

    private static boolean differs(BigDecimal requested, BigDecimal stored) {
        return requested != null && (stored == null || requested.compareTo(stored) != 0);
    }

    private static boolean sameRawOptions(List<SystemPolicyOptionVO> requested, List<SystemPolicyOptionVO> stored) {
        int storedSize = stored == null ? 0 : stored.size();
        if (requested.size() != storedSize) {
            return false;
        }
        for (int i = 0; i < storedSize; i++) {
            SystemPolicyOptionVO left = requested.get(i);
            SystemPolicyOptionVO right = stored.get(i);
            if (left == null || !trim(left.getValue()).equals(trim(right.getValue()))
                    || !trim(left.getLabel()).equals(trim(right.getLabel()))) {
                return false;
            }
        }
        return true;
    }

    /** 비플랫폼 값 수정 요청에서 생략된 정의 필드를 현재 저장값으로 채워 기존 검증 경로를 그대로 쓴다. */
    private static void fillDefinitionFromCurrent(SystemPolicySaveRequestVO request, SystemPolicyVO current) {
        if (current.isSystemPolicy()) {
            return;
        }
        if (request.getPolicyName() == null) {
            request.setPolicyName(current.getPolicyName());
        }
        if (request.getCategory() == null) {
            request.setCategory(current.getCategory());
        }
        if (request.getDescription() == null) {
            request.setDescription(current.getDescription());
        }
        if (request.getOptions() == null) {
            request.setOptions(current.getOptions());
        }
        if (request.getMinValue() == null) {
            request.setMinValue(current.getMinValue());
        }
        if (request.getMaxValue() == null) {
            request.setMaxValue(current.getMaxValue());
        }
        if (request.getUnit() == null) {
            request.setUnit(current.getUnit());
        }
    }

    private SystemPolicyVO lockPolicy(Long tenantId, Long policyId, boolean platformAdmin) throws Exception {
        if (policyId == null) {
            throw badRequest("정책 ID가 필요합니다.");
        }
        SystemPolicyVO current = systemPolicyDAO.selectPolicyByIdForUpdate(idParams(tenantId, policyId, !platformAdmin));
        if (current == null || (!platformAdmin && isPlatformOnly(current))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "정책을 찾을 수 없습니다.");
        }
        hydrate(current);
        return current;
    }

    private SystemPolicyVO reloadOrDefault(Long tenantId, Long policyId, SystemPolicyVO fallback, boolean platformAdmin)
            throws Exception {
        SystemPolicyVO saved = systemPolicyDAO.selectPolicyById(idParams(tenantId, policyId, !platformAdmin));
        if (saved == null) {
            return fallback;
        }
        hydrate(saved);
        return saved;
    }

    private void insertHistory(Long tenantId, Long actorId, Long policyId, String policyCode, String action,
            String beforeValueJson, String afterValueJson, SystemPolicyVO before, SystemPolicyVO after) throws Exception {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("policyId", policyId);
        params.put("policyCode", policyCode);
        params.put("action", action);
        params.put("beforeValueJson", beforeValueJson);
        params.put("afterValueJson", afterValueJson);
        params.put("beforeSnapshotJson", before == null ? null : writeJson(before));
        params.put("afterSnapshotJson", after == null ? null : writeJson(after));
        params.put("actorId", actorId);
        systemPolicyDAO.insertPolicyHistory(params);
    }

    private Definition normalizeSystemDefinition(SystemPolicyVO current, SystemPolicySaveRequestVO request) {
        if (!BUILT_IN_CODES.contains(current.getPolicyCode())) {
            throw badRequest("지원하지 않는 시스템 정책입니다.");
        }
        if (request.getMinValue() != null || request.getMaxValue() != null) {
            throw badRequest("시스템 기본 정책의 범위는 변경할 수 없습니다.");
        }
        String currentUnit = current.getUnit() == null ? "" : current.getUnit();
        if (request.getUnit() != null && !trim(request.getUnit()).equals(currentUnit)) {
            throw badRequest("시스템 기본 정책의 단위는 변경할 수 없습니다.");
        }
        List<SystemPolicyOptionVO> options = current.getOptions();
        if (request.getOptions() != null && !sameOptions(normalizeOptions(request.getOptions()), options)) {
            throw badRequest("시스템 기본 정책의 선택지는 변경할 수 없습니다.");
        }
        JsonNode value = request.getValue();
        if (value == null || !value.isTextual() || !optionValues(options).contains(value.textValue())) {
            throw badRequest("허용된 선택지 값만 저장할 수 있습니다.");
        }
        requireUnchanged(request.getPolicyName(), current.getPolicyName(), "정책명");
        requireUnchanged(request.getCategory(), current.getCategory(), "분류");
        requireUnchanged(request.getDescription(), current.getDescription(), "설명");
        Definition definition = new Definition();
        definition.policyName = current.getPolicyName();
        definition.category = current.getCategory();
        definition.description = current.getDescription() == null ? "" : current.getDescription();
        definition.value = value;
        definition.valueJson = writeJson(value);
        definition.options = options;
        definition.optionsJson = writeJson(options);
        definition.unit = currentUnit;
        return definition;
    }

    /**
     * 테넌트 컬럼과 연동되지 않는 시스템 필수 정책의 정의(정책명·분류·설명·단위·선택지·범위)는 변경할 수 없고,
     * 값은 정책 값 유형의 일반 검증을 그대로 거친다.
     */
    private Definition normalizeLockedSystemDefinition(Long tenantId, SystemPolicyVO current,
            SystemPolicySaveRequestVO request) throws Exception {
        requireUnchanged(request.getPolicyName(), current.getPolicyName(), "정책명");
        requireUnchanged(request.getCategory(), current.getCategory(), "분류");
        requireUnchanged(request.getDescription(), current.getDescription(), "설명");
        requireUnchanged(request.getUnit(), current.getUnit(), "단위");
        // 선택지는 SELECT 정책에만 의미가 있다. 다른 값 유형은 화면이 보내는 빈 선택지([])를 무시한다.
        if ("SELECT".equals(current.getValueType()) && request.getOptions() != null
                && !sameOptions(normalizeOptions(request.getOptions()), current.getOptions())) {
            throw badRequest("시스템 기본 정책의 선택지는 변경할 수 없습니다.");
        }
        requireSameNumber(request.getMinValue(), current.getMinValue());
        requireSameNumber(request.getMaxValue(), current.getMaxValue());
        request.setPolicyName(current.getPolicyName());
        request.setCategory(current.getCategory());
        request.setDescription(current.getDescription() == null ? "" : current.getDescription());
        request.setUnit(current.getUnit() == null ? "" : current.getUnit());
        request.setOptions(current.getOptions());
        request.setMinValue(current.getMinValue());
        request.setMaxValue(current.getMaxValue());
        return normalizeDefinition(tenantId, current.getValueType(), current.getPolicyCode(), request);
    }

    private static void requireSameNumber(BigDecimal requested, BigDecimal stored) {
        if (requested != null && (stored == null || requested.compareTo(stored) != 0)) {
            throw badRequest("시스템 기본 정책의 범위는 변경할 수 없습니다.");
        }
    }

    private static void requireUnchanged(String requested, String stored, String label) {
        if (requested != null && !trim(requested).equals(trim(stored))) {
            throw badRequest("시스템 기본 정책의 " + label + "은(는) 변경할 수 없습니다.");
        }
    }

    private Definition normalizeDefinition(Long tenantId, String type, String code, SystemPolicySaveRequestVO request) throws Exception {
        Definition definition = normalizeCommon(request);
        JsonNode value = request.getValue();
        if (value == null || value.isNull() || value.isMissingNode()) {
            throw badRequest("정책 값은 필수입니다.");
        }
        definition.options = Collections.emptyList();
        definition.unit = "";
        if ("BOOLEAN".equals(type)) {
            if (!value.isBoolean()) {
                throw badRequest("BOOLEAN 정책 값은 true 또는 false여야 합니다.");
            }
        } else if ("NUMBER".equals(type)) {
            if (code != null && code.startsWith(GRID_DECIMAL_PREFIX) && value.isObject()) {
                if (value.has("number")) {
                    com.fasterxml.jackson.databind.node.ObjectNode rules = MAPPER.createObjectNode();
                    for (String numericType : GRID_NUMERIC_TYPES) {
                        JsonNode rule = value.get(numericType);
                        if (rule == null || !rule.isObject()) {
                            throw badRequest("숫자 타입별 소수점 설정이 모두 필요합니다.");
                        }
                        validateGridDecimalValue(rule, request.getMinValue(), request.getMaxValue());
                        rules.set(numericType, normalizeGridDecimalValue(rule));
                    }
                    value = rules;
                } else {
                    validateGridDecimalValue(value, request.getMinValue(), request.getMaxValue());
                    value = normalizeGridDecimalValue(value);
                }
            } else {
                validateNumber(value, request.getMinValue(), request.getMaxValue());
            }
            definition.minValue = request.getMinValue();
            definition.maxValue = request.getMaxValue();
            definition.unit = trim(request.getUnit());
            if (definition.unit.length() > MAX_UNIT) {
                throw badRequest("단위는 30자 이하여야 합니다.");
            }
        } else if ("SELECT".equals(type)) {
            List<SystemPolicyOptionVO> options = normalizeOptions(request.getOptions());
            if (!value.isTextual() || !optionValues(options).contains(value.textValue())) {
                throw badRequest("SELECT 정책 값은 선택지 중 하나여야 합니다.");
            }
            definition.options = options;
        } else if ("TEXT".equals(type)) {
            if (!value.isTextual() || value.textValue().length() > MAX_TEXT) {
                throw badRequest("TEXT 정책 값은 2000자 이하 문자열이어야 합니다.");
            }
        } else if ("DATE".equals(type)) {
            validateDate(value);
        } else if ("USER_LIST".equals(type)) {
            validateUsers(tenantId, value);
        } else {
            throw badRequest("지원하지 않는 값 유형입니다.");
        }
        definition.value = value;
        definition.valueJson = writeJson(value);
        definition.optionsJson = writeJson(definition.options);
        return definition;
    }

    private Definition normalizeCommon(SystemPolicySaveRequestVO request) {
        Definition definition = new Definition();
        definition.policyName = requireText(request.getPolicyName(), MAX_NAME, "정책명");
        definition.category = requireText(request.getCategory(), MAX_CATEGORY, "분류");
        definition.description = trim(request.getDescription());
        if (definition.description.length() > MAX_DESCRIPTION) {
            throw badRequest("설명은 1000자 이하여야 합니다.");
        }
        return definition;
    }

    private void validateGridDecimalValue(JsonNode value, BigDecimal min, BigDecimal max) {
        JsonNode places = value.get("places");
        if (places == null || !places.isIntegralNumber()) {
            throw badRequest("소수점 자릿수(places)는 정수여야 합니다.");
        }
        validateNumber(places, min, max);
        if (places.intValue() < 0 || places.intValue() > MAX_GRID_DECIMALS) {
            throw badRequest("소수점 자릿수는 0~" + MAX_GRID_DECIMALS + " 범위여야 합니다.");
        }
        JsonNode zeros = value.get("trailingZeros");
        if (zeros != null && !(zeros.isTextual() && GRID_ZERO_MODES.contains(zeros.textValue()))) {
            throw badRequest("0 표시 방식은 FIXED 또는 AUTO여야 합니다.");
        }
        JsonNode rounding = value.get("rounding");
        if (rounding != null && !(rounding.isTextual() && GRID_ROUNDING_MODES.contains(rounding.textValue()))) {
            throw badRequest("반올림 방식은 HALF_UP, UP, DOWN 중 하나여야 합니다.");
        }
    }

    private JsonNode normalizeGridDecimalValue(JsonNode value) {
        com.fasterxml.jackson.databind.node.ObjectNode node = MAPPER.createObjectNode();
        node.put("places", value.get("places").intValue());
        node.put("trailingZeros", value.has("trailingZeros") ? value.get("trailingZeros").textValue() : "FIXED");
        node.put("rounding", value.has("rounding") ? value.get("rounding").textValue() : "HALF_UP");
        return node;
    }

    private void validateNumber(JsonNode value, BigDecimal min, BigDecimal max) {
        if (!value.isNumber()) {
            throw badRequest("NUMBER 정책 값은 숫자여야 합니다.");
        }
        if ((value.isDouble() || value.isFloat()) && (Double.isNaN(value.doubleValue()) || Double.isInfinite(value.doubleValue()))) {
            throw badRequest("NUMBER 정책 값은 유한한 숫자여야 합니다.");
        }
        if (min != null && max != null && min.compareTo(max) > 0) {
            throw badRequest("최소값은 최대값보다 클 수 없습니다.");
        }
        BigDecimal number = value.decimalValue();
        if ((min != null && number.compareTo(min) < 0) || (max != null && number.compareTo(max) > 0)) {
            throw badRequest("NUMBER 정책 값이 허용 범위를 벗어났습니다.");
        }
    }

    private void validateDate(JsonNode value) {
        if (!value.isTextual()) {
            throw badRequest("DATE 정책 값은 YYYY-MM-DD 문자열이어야 합니다.");
        }
        try {
            LocalDate.parse(value.textValue(), DATE_FORMAT);
        } catch (DateTimeParseException ex) {
            throw badRequest("DATE 정책 값은 유효한 YYYY-MM-DD 날짜여야 합니다.");
        }
    }

    private void validateUsers(Long tenantId, JsonNode value) throws Exception {
        if (!value.isArray() || value.size() > MAX_USERS) {
            throw badRequest("USER_LIST 정책 값은 최대 100명의 사용자 ID 배열이어야 합니다.");
        }
        Set<Long> ids = new LinkedHashSet<Long>();
        for (JsonNode item : value) {
            if (!item.isIntegralNumber() || !item.canConvertToLong() || item.longValue() <= 0) {
                throw badRequest("USER_LIST 정책 값은 양의 정수 사용자 ID여야 합니다.");
            }
            if (!ids.add(item.longValue())) {
                throw badRequest("USER_LIST 정책 값에 중복 사용자가 있습니다.");
            }
        }
        if (ids.isEmpty()) {
            return;
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("userIds", new ArrayList<Long>(ids));
        if (systemPolicyDAO.countActiveUsersByIds(params) != ids.size()) {
            throw badRequest("현재 테넌트의 사용 중인 사용자만 선택할 수 있습니다.");
        }
    }

    private List<SystemPolicyOptionVO> normalizeOptions(List<SystemPolicyOptionVO> options) {
        if (options == null || options.isEmpty() || options.size() > MAX_OPTIONS) {
            throw badRequest("SELECT 정책 선택지는 1~50개여야 합니다.");
        }
        List<SystemPolicyOptionVO> normalized = new ArrayList<SystemPolicyOptionVO>();
        Set<String> values = new HashSet<String>();
        for (SystemPolicyOptionVO option : options) {
            if (option == null) {
                throw badRequest("선택지 값과 표시명은 필수입니다.");
            }
            String value = requireText(option.getValue(), MAX_OPTION_TEXT, "선택지 값");
            String label = requireText(option.getLabel(), MAX_OPTION_TEXT, "선택지 표시명");
            if (!values.add(value)) {
                throw badRequest("선택지 값은 중복될 수 없습니다.");
            }
            normalized.add(new SystemPolicyOptionVO(value, label));
        }
        return normalized;
    }

    private boolean sameOptions(List<SystemPolicyOptionVO> left, List<SystemPolicyOptionVO> right) {
        if (left == null || right == null || left.size() != right.size()) {
            return false;
        }
        for (int i = 0; i < left.size(); i++) {
            if (!left.get(i).getValue().equals(right.get(i).getValue())
                    || !left.get(i).getLabel().equals(right.get(i).getLabel())) {
                return false;
            }
        }
        return true;
    }

    private Set<String> optionValues(List<SystemPolicyOptionVO> options) {
        Set<String> values = new HashSet<String>();
        if (options != null) {
            for (SystemPolicyOptionVO option : options) {
                values.add(option.getValue());
            }
        }
        return values;
    }

    private void hydrate(SystemPolicyVO policy) {
        policy.setValue(readJson(policy.getValueJson()));
        policy.setOptions(readOptions(policy.getOptionsJson()));
        if (policy.getUnit() == null) {
            policy.setUnit("");
        }
        if (policy.getDescription() == null) {
            policy.setDescription("");
        }
    }

    private static JsonNode readJson(String json) {
        if (json == null) {
            return null;
        }
        try {
            return MAPPER.readTree(json);
        } catch (Exception ex) {
            throw new IllegalStateException("저장된 정책 JSON을 해석할 수 없습니다.", ex);
        }
    }

    private static List<SystemPolicyOptionVO> readOptions(String json) {
        if (!StringUtils.hasText(json)) {
            return new ArrayList<SystemPolicyOptionVO>();
        }
        try {
            return MAPPER.readValue(json, OPTION_LIST);
        } catch (Exception ex) {
            throw new IllegalStateException("저장된 정책 선택지를 해석할 수 없습니다.", ex);
        }
    }

    private static String writeJson(Object value) {
        if (value == null) {
            return null;
        }
        try {
            return MAPPER.writeValueAsString(value);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("정책 JSON을 생성할 수 없습니다.", ex);
        }
    }

    private static String escapeLike(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private static Map<String, Object> idParams(Long tenantId, Long policyId) {
        return idParams(tenantId, policyId, false);
    }

    private static Map<String, Object> idParams(Long tenantId, Long policyId, boolean excludePlatformOnly) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("policyId", policyId);
        params.put("excludePlatformOnly", excludePlatformOnly);
        return params;
    }

    private static void requireRequest(SystemPolicySaveRequestVO request) {
        if (request == null) {
            throw badRequest("요청 본문이 필요합니다.");
        }
    }

    private static String requireText(String value, int maxLength, String label) {
        String trimmed = trim(value);
        if (trimmed.isEmpty()) {
            throw badRequest(label + "은(는) 필수입니다.");
        }
        if (trimmed.length() > maxLength) {
            throw badRequest(label + "은(는) " + maxLength + "자 이하여야 합니다.");
        }
        return trimmed;
    }

    private static String trim(String value) {
        return value == null ? "" : value.trim();
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private static ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    private static final class Definition {
        private String policyName;
        private String category;
        private String description;
        private JsonNode value;
        private String valueJson;
        private List<SystemPolicyOptionVO> options;
        private String optionsJson;
        private BigDecimal minValue;
        private BigDecimal maxValue;
        private String unit;
        private String platformOnlyAt;

        private Map<String, Object> toParams(Long tenantId, Long actorId) {
            Map<String, Object> params = new HashMap<String, Object>();
            params.put("tenantId", tenantId);
            params.put("actorId", actorId);
            params.put("policyName", policyName);
            params.put("category", category);
            params.put("description", description);
            params.put("valueJson", valueJson);
            params.put("optionsJson", optionsJson);
            params.put("minValue", minValue);
            params.put("maxValue", maxValue);
            params.put("unit", unit);
            params.put("platformOnlyAt", platformOnlyAt == null ? "N" : platformOnlyAt);
            return params;
        }

        private SystemPolicyVO toPolicy(Long policyId, String code, String type, int version, boolean systemPolicy) {
            SystemPolicyVO policy = new SystemPolicyVO();
            policy.setPolicyId(policyId);
            policy.setPolicyCode(code);
            policy.setPolicyName(policyName);
            policy.setCategory(category);
            policy.setDescription(description);
            policy.setValueType(type);
            policy.setValue(value);
            policy.setOptions(options);
            policy.setMinValue(minValue);
            policy.setMaxValue(maxValue);
            policy.setUnit(unit);
            policy.setVersion(version);
            policy.setSystemPolicy(systemPolicy);
            policy.setPlatformOnlyAt(platformOnlyAt == null ? "N" : platformOnlyAt);
            return policy;
        }
    }
}