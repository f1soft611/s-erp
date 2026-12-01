package egovframework.let.sales.shipment.statement.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.service.ShareDocumentProvider.SharedDocument;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;
import egovframework.let.system.menus.domain.model.MenuTreeNodeVO;
import egovframework.let.system.menus.domain.model.MyMenuResponseVO;
import egovframework.let.system.menus.service.SystemMenuService;

class SalesStatementShareProviderTest {
    @Mock private SalesStatementServiceImpl service;
    @Mock private SystemMenuService menus;
    private final ObjectMapper mapper = new ObjectMapper();
    private SalesStatementShareProvider provider;
    private LoginVO user;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        provider = new SalesStatementShareProvider(service, menus);
        user = new LoginVO();
        user.setTenantId(9L);
        user.setId("user-1");
        user.setRoleCode("TENANT_USER");
    }

    private MyMenuResponseVO tree(String menuPath, boolean read) {
        MenuTreeNodeVO module = new MenuTreeNodeVO();
        module.setPath("/sales");
        MenuTreeNodeVO menu = new MenuTreeNodeVO();
        menu.setPath(menuPath);
        menu.setPermissions(new MenuPermissionVO(read, false, false, false));
        module.setChildren(Collections.singletonList(menu));
        MyMenuResponseVO tree = new MyMenuResponseVO();
        tree.setMenus(Collections.singletonList(module));
        return tree;
    }

    private Map<String, Object> statement() {
        Map<String, Object> detail = new HashMap<String, Object>();
        detail.put("salesStatementDetailId", 2L);
        detail.put("deliveryQty", new BigDecimal("5.000000"));
        detail.put("unitPrice", new BigDecimal("1200.123456"));
        List<Map<String, Object>> details = new ArrayList<Map<String, Object>>();
        details.add(detail);
        Map<String, Object> item = new HashMap<String, Object>();
        item.put("salesStatementId", 3L);
        item.put("statementNo", "TS-1");
        item.put("totalAmt", new BigDecimal("6875.000000"));
        item.put("customerName", "세상종합상사");
        item.put("customerEmailAddress", "buyer@example.com");
        item.put("createdBy", "u1");
        item.put("createdByName", "작성자");
        item.put("createdByProfileImage", "data:image/png;base64,AAAA");
        item.put("details", details);
        return item;
    }

    private JsonNode json(String text) throws Exception {
        return mapper.readTree(text);
    }

    @Test
    void declaresTheStatementDocType() {
        assertThat(provider.docType()).isEqualTo("SALES_STATEMENT");
    }

    @Test
    void deniesUsersWithoutReadPermissionOnEitherStatementMenu() throws Exception {
        when(menus.getMyMenuTree(9L, "user-1", null, "TENANT_USER"))
                .thenReturn(tree("/sales/delivery/statement-status", false));

        assertThatThrownBy(() -> provider.load(user, 3L, null)).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(service);
    }

    @Test
    void allowsReadPermissionOnTheCreateMenuToo() throws Exception {
        when(menus.getMyMenuTree(9L, "user-1", null, "TENANT_USER"))
                .thenReturn(tree("/sales/delivery/statement-create", true));
        when(service.get(9L, "user-1", 3L)).thenReturn(statement());

        assertThat(provider.load(user, 3L, null).getTitle()).isEqualTo("거래명세서 TS-1");
    }

    @Test
    @SuppressWarnings("unchecked")
    void buildsTheSnapshotFromServerDataWithoutAuthorOrMailFieldsAndWithExactDecimalStrings() throws Exception {
        when(menus.getMyMenuTree(9L, "user-1", null, "TENANT_USER"))
                .thenReturn(tree("/sales/delivery/statement-status", true));
        when(service.get(9L, "user-1", 3L)).thenReturn(statement());

        SharedDocument document = provider.load(user, 3L, null);
        Map<String, Object> payload = (Map<String, Object>) document.getPayload();
        Map<String, Object> item = (Map<String, Object>) payload.get("item");

        assertThat(item).containsEntry("statementNo", "TS-1").containsEntry("totalAmt", "6875.000000")
                .doesNotContainKeys("createdBy", "createdByName", "createdByProfileImage", "customerEmailAddress");
        Map<String, Object> detail = ((List<Map<String, Object>>) item.get("details")).get(0);
        assertThat(detail).containsEntry("deliveryQty", "5.000000").containsEntry("unitPrice", "1200.123456")
                .containsEntry("salesStatementDetailId", 2L);
        assertThat((Map<String, Object>) payload.get("rules")).isEmpty();
    }

    @Test
    @SuppressWarnings("unchecked")
    void keepsOnlyValidDecimalRulesFromTheClientOptionsAndIgnoresUnknownKeys() throws Exception {
        when(menus.getMyMenuTree(9L, "user-1", null, "TENANT_USER"))
                .thenReturn(tree("/sales/delivery/statement-status", true));
        when(service.get(9L, "user-1", 3L)).thenReturn(statement());
        JsonNode options = json("{\"rules\":{\"priceRule\":{\"places\":3,\"rounding\":\"DOWN\",\"trailingZeros\":\"FIXED\"},"
                + "\"quantityRule\":{\"places\":0,\"rounding\":\"HALF_UP\"},\"evil\":{\"places\":1}},\"item\":{\"x\":1}}");

        Map<String, Object> payload = (Map<String, Object>) provider.load(user, 3L, options).getPayload();
        Map<String, Object> rules = (Map<String, Object>) payload.get("rules");

        assertThat(rules).containsOnlyKeys("priceRule", "quantityRule");
        assertThat((Map<String, Object>) rules.get("priceRule"))
                .containsEntry("places", 3).containsEntry("rounding", "DOWN").containsEntry("trailingZeros", "FIXED");
        assertThat((Map<String, Object>) payload.get("item")).doesNotContainKey("x");
    }

    @Test
    void rejectsMalformedDecimalRules() throws Exception {
        when(menus.getMyMenuTree(9L, "user-1", null, "TENANT_USER"))
                .thenReturn(tree("/sales/delivery/statement-status", true));
        when(service.get(9L, "user-1", 3L)).thenReturn(statement());

        for (String bad : new String[] {
            "{\"rules\":{\"priceRule\":{\"places\":99,\"rounding\":\"HALF_UP\"}}}",
            "{\"rules\":{\"priceRule\":{\"places\":2,\"rounding\":\"SIDEWAYS\"}}}",
            "{\"rules\":{\"priceRule\":{\"places\":\"two\",\"rounding\":\"UP\"}}}",
            "{\"rules\":{\"priceRule\":{\"places\":2,\"rounding\":\"UP\",\"trailingZeros\":\"MAYBE\"}}}",
            "{\"rules\":[1,2]}",
        }) {
            assertThatThrownBy(() -> provider.load(user, 3L, json(bad))).as(bad)
                    .isInstanceOf(IllegalArgumentException.class);
        }
    }

    @Test
    void letsAMissingStatementPropagateAs404() throws Exception {
        when(menus.getMyMenuTree(9L, "user-1", null, "TENANT_USER"))
                .thenReturn(tree("/sales/delivery/statement-status", true));
        when(service.get(9L, "user-1", 999L))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "거래명세서를 찾을 수 없습니다."));

        assertThatThrownBy(() -> provider.load(user, 999L, null)).isInstanceOfSatisfying(ResponseStatusException.class,
                ex -> assertThat(ex.getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
    }
}
