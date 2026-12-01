package egovframework.let.sales.shipment.statement.service.impl;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import com.fasterxml.jackson.databind.JsonNode;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.service.ShareDocumentProvider;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;
import egovframework.let.system.menus.domain.model.MenuTreeNodeVO;
import egovframework.let.system.menus.domain.model.MyMenuResponseVO;
import egovframework.let.system.menus.service.SystemMenuService;

/**
 * 거래명세서 공유 스냅샷 공급자. 명세서를 서버에서 다시 읽어 만들고(클라이언트 내용은 쓰지 않음),
 * 명세서 등록·현황 메뉴의 조회 권한이 있는 사용자만 허용한다.
 */
@Component
public class SalesStatementShareProvider implements ShareDocumentProvider {

    public static final String DOC_TYPE = "SALES_STATEMENT";
    private static final List<String> RULE_KEYS =
            Arrays.asList("quantityRule", "priceRule", "amountRule", "supplyRule", "vatRule");
    private static final List<String> ROUNDINGS = Arrays.asList("HALF_UP", "UP", "DOWN");
    private static final List<String> TRAILING_ZEROS = Arrays.asList("FIXED", "AUTO");
    /** 출력에 쓰지 않거나 받는 사람에게 보일 필요가 없는 필드 */
    private static final List<String> EXCLUDED_ITEM_KEYS = Arrays.asList(
            "createdBy", "createdByName", "createdByProfileImage", "customerEmailAddress");

    private final SalesStatementServiceImpl statements;
    private final SystemMenuService menus;

    public SalesStatementShareProvider(SalesStatementServiceImpl statements, SystemMenuService menus) {
        this.statements = statements;
        this.menus = menus;
    }

    @Override
    public String docType() {
        return DOC_TYPE;
    }

    @Override
    public SharedDocument load(LoginVO user, Long docRefId, JsonNode options) throws Exception {
        requireReadPermission(user);
        Map<String, Object> source = statements.get(user.getTenantId(), user.getId(), docRefId);
        Map<String, Object> item = new LinkedHashMap<String, Object>();
        for (Map.Entry<String, Object> entry : source.entrySet()) {
            if (!EXCLUDED_ITEM_KEYS.contains(entry.getKey())) {
                item.put(entry.getKey(), exact(entry.getValue()));
            }
        }
        Map<String, Object> payload = new LinkedHashMap<String, Object>();
        payload.put("item", item);
        payload.put("rules", sanitizeRules(options));
        return new SharedDocument("거래명세서 " + item.get("statementNo"), payload);
    }

    private void requireReadPermission(LoginVO user) throws Exception {
        if (user == null || user.getTenantId() == null || !StringUtils.hasText(user.getId())) {
            throw new AccessDeniedException("인증 정보가 없습니다.");
        }
        MyMenuResponseVO tree = menus.getMyMenuTree(user.getTenantId(), user.getId(), user.getRoleId(), user.getRoleCode());
        if (!canRead(tree, "statement-create") && !canRead(tree, "statement-status")) {
            throw new AccessDeniedException("거래명세서를 공유할 권한이 없습니다.");
        }
    }

    private boolean canRead(MyMenuResponseVO tree, String key) {
        if (tree == null || tree.getMenus() == null) {
            return false;
        }
        for (MenuTreeNodeVO module : tree.getMenus()) {
            if ("/sales".equals(trimSlash(module.getPath())) && readable(module.getChildren(), key)) {
                return true;
            }
        }
        return false;
    }

    private boolean readable(List<MenuTreeNodeVO> nodes, String key) {
        if (nodes == null) {
            return false;
        }
        for (MenuTreeNodeVO node : nodes) {
            MenuPermissionVO permission = node.getPermissions();
            if (trimSlash(node.getPath()).endsWith("/" + key) && permission != null && permission.isRead()) {
                return true;
            }
            if (readable(node.getChildren(), key)) {
                return true;
            }
        }
        return false;
    }

    private String trimSlash(String path) {
        if (path == null) {
            return "";
        }
        return path.endsWith("/") ? path.substring(0, path.length() - 1) : path;
    }

    /** 소수 정밀도를 잃지 않도록 BigDecimal은 문자열로 담는다(화면의 정밀 소수 처리와 같은 형태). */
    @SuppressWarnings("unchecked")
    private Object exact(Object value) {
        if (value instanceof BigDecimal) {
            return ((BigDecimal) value).toPlainString();
        }
        if (value instanceof Map) {
            Map<String, Object> copy = new LinkedHashMap<String, Object>();
            for (Map.Entry<String, Object> entry : ((Map<String, Object>) value).entrySet()) {
                copy.put(entry.getKey(), exact(entry.getValue()));
            }
            return copy;
        }
        if (value instanceof List) {
            List<Object> copy = new ArrayList<Object>();
            for (Object element : (List<Object>) value) {
                copy.add(exact(element));
            }
            return copy;
        }
        return value;
    }

    private Map<String, Object> sanitizeRules(JsonNode options) {
        Map<String, Object> rules = new HashMap<String, Object>();
        if (options == null || options.get("rules") == null || options.get("rules").isNull()) {
            return rules;
        }
        JsonNode node = options.get("rules");
        if (!node.isObject()) {
            throw new IllegalArgumentException("소수점 규칙 형식이 올바르지 않습니다.");
        }
        for (String key : RULE_KEYS) {
            JsonNode rule = node.get(key);
            if (rule == null || rule.isNull()) {
                continue;
            }
            rules.put(key, sanitizeRule(rule));
        }
        return rules;
    }

    private Map<String, Object> sanitizeRule(JsonNode rule) {
        JsonNode places = rule.get("places");
        JsonNode rounding = rule.get("rounding");
        if (!rule.isObject() || places == null || !places.isInt() || places.asInt() < 0 || places.asInt() > 10
                || rounding == null || !rounding.isTextual() || !ROUNDINGS.contains(rounding.asText())) {
            throw new IllegalArgumentException("소수점 규칙 값이 올바르지 않습니다.");
        }
        Map<String, Object> clean = new LinkedHashMap<String, Object>();
        clean.put("places", places.asInt());
        clean.put("rounding", rounding.asText());
        JsonNode trailing = rule.get("trailingZeros");
        if (trailing != null && !trailing.isNull()) {
            if (!trailing.isTextual() || !TRAILING_ZEROS.contains(trailing.asText())) {
                throw new IllegalArgumentException("소수점 규칙 값이 올바르지 않습니다.");
            }
            clean.put("trailingZeros", trailing.asText());
        }
        return clean;
    }
}
