package egovframework.let.search;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.search.domain.model.BusinessDocumentRowVO;
import egovframework.let.search.domain.model.RelatedDocLink;
import egovframework.let.search.domain.model.RelatedDocumentsVO;
import egovframework.let.search.domain.model.RelatedItemVO;
import egovframework.let.search.domain.model.RelatedLinkVO;
import egovframework.let.search.domain.model.SearchDocType;
import egovframework.let.search.domain.repository.UnifiedSearchDAO;
import egovframework.let.search.service.impl.RelatedDocumentServiceImpl;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;
import egovframework.let.system.menus.domain.model.MenuTreeNodeVO;
import egovframework.let.system.menus.domain.model.MyMenuResponseVO;
import egovframework.let.system.menus.service.SystemMenuService;

class RelatedDocumentServiceTest {
    private final SystemMenuService menus = mock(SystemMenuService.class);
    private final UnifiedSearchDAO dao = mock(UnifiedSearchDAO.class);
    private final RelatedDocumentServiceImpl service = new RelatedDocumentServiceImpl(menus, dao);
    /** 연결: 종류 -> {상위 ID, 하위 ID} */
    private final Map<RelatedDocLink, List<long[]>> links = new HashMap<>();
    /** 삭제되었거나 없는 문서 "TYPE:id" */
    private final Set<String> missing = new LinkedHashSet<>();
    private LoginVO user;

    @BeforeEach
    @SuppressWarnings("unchecked")
    void setUp() throws Exception {
        user = new LoginVO();
        user.setTenantId(4L);
        user.setUniqId("9");
        user.setId("test-login");
        allow(SearchDocType.values());
        when(dao.selectDocumentHeaders(anyMap())).thenAnswer(call -> {
            Map<String, Object> params = call.getArgument(0);
            SearchDocType type = (SearchDocType) params.get("type");
            List<BusinessDocumentRowVO> rows = new ArrayList<>();
            for (String id : ((String) params.get("ids")).split(",")) {
                if (!missing.contains(type.name() + ":" + id)) rows.add(row(type, Long.parseLong(id)));
            }
            return rows;
        });
        when(dao.selectRelatedLinks(anyMap())).thenAnswer(call -> {
            Map<String, Object> params = call.getArgument(0);
            boolean downstream = (Boolean) params.get("downstream");
            Set<String> ids = new LinkedHashSet<>(Arrays.asList(((String) params.get("ids")).split(",")));
            return links.getOrDefault((RelatedDocLink) params.get("link"), new ArrayList<>()).stream()
                    .filter(pair -> ids.contains(String.valueOf(pair[downstream ? 0 : 1])))
                    .map(pair -> new RelatedLinkVO(pair[0], pair[1]))
                    .collect(Collectors.toList());
        });
    }

    @Test
    void followsBothDirectionsWithoutMixingSiblings() throws Exception {
        link(RelatedDocLink.QUOTATION_ORDER, 1, 10);
        link(RelatedDocLink.ORDER_DELIVERY, 10, 20);
        link(RelatedDocLink.DELIVERY_STATEMENT, 20, 30);
        link(RelatedDocLink.ORDER_PACKAGE, 10, 40);

        RelatedDocumentsVO result = service.related(user, "SALES_DELIVERY", 20);

        assertEquals(Arrays.asList("SALES_ORDER:10:1", "SALES_QUOTATION:1:2"), keys(result.getUpstream()));
        assertEquals(Arrays.asList("SALES_STATEMENT:30:1"), keys(result.getDownstream()));
        assertFalse(result.isTruncated());
    }

    @Test
    void placesDocumentAtLongestDepthUnderItsNearestParent() throws Exception {
        link(RelatedDocLink.ORDER_DELIVERY, 10, 20);
        link(RelatedDocLink.ORDER_PLAN, 10, 15);
        link(RelatedDocLink.PLAN_DELIVERY, 15, 20);
        link(RelatedDocLink.ORDER_PACKAGE, 10, 40);
        link(RelatedDocLink.PACKAGE_BATCH, 40, 50);

        RelatedDocumentsVO result = service.related(user, "SALES_ORDER", 10);

        assertEquals(Arrays.asList("SALES_DELIVERY_PLAN:15:1", "SALES_DELIVERY:20:2",
                "PRODUCTION_PACKAGE:40:1", "PRODUCTION_BATCH:50:2"), keys(result.getDownstream()));
    }

    @Test
    void skipsDeletedDocumentsAndDoesNotPassThroughThem() throws Exception {
        link(RelatedDocLink.ORDER_DELIVERY, 10, 20);
        link(RelatedDocLink.DELIVERY_STATEMENT, 20, 30);
        missing.add("SALES_DELIVERY:20");

        assertTrue(service.related(user, "SALES_ORDER", 10).getDownstream().isEmpty());
    }

    @Test
    void hidesUnreadableTypesButKeepsFollowingThem() throws Exception {
        allow(SearchDocType.SALES_ORDER, SearchDocType.SALES_STATEMENT);
        link(RelatedDocLink.ORDER_DELIVERY, 10, 20);
        link(RelatedDocLink.DELIVERY_STATEMENT, 20, 30);

        assertEquals(Arrays.asList("SALES_STATEMENT:30:1"),
                keys(service.related(user, "SALES_ORDER", 10).getDownstream()));
    }

    @Test
    void itemsCarryOpenTarget() throws Exception {
        link(RelatedDocLink.ORDER_DELIVERY, 10, 20);

        RelatedItemVO item = service.related(user, "SALES_ORDER", 10).getDownstream().get(0);

        assertEquals("SALES_DELIVERY", item.getItem().getTarget().getDocType());
        assertEquals(Long.valueOf(20L), item.getItem().getTarget().getId());
        assertEquals("NO-20", item.getItem().getTitle());
    }

    @Test
    void truncatesAfterOneHundredDocumentsPerDirection() throws Exception {
        for (int i = 0; i < 101; i++) link(RelatedDocLink.ORDER_DELIVERY, 10, 100 + i);

        RelatedDocumentsVO result = service.related(user, "SALES_ORDER", 10);

        assertEquals(100, result.getDownstream().size());
        assertTrue(result.isTruncated());
    }

    @Test
    void rejectsUnknownTypeUnreadableRootAndMissingRoot() throws Exception {
        assertEquals(HttpStatus.BAD_REQUEST, status("NOTICE", 1));
        assertEquals(HttpStatus.BAD_REQUEST, status("SALES_ORDER", 0));
        missing.add("SALES_ORDER:99");
        assertEquals(HttpStatus.NOT_FOUND, status("SALES_ORDER", 99));
        allow(SearchDocType.SALES_DELIVERY);
        assertEquals(HttpStatus.FORBIDDEN, status("SALES_ORDER", 10));
        user.setTenantId(null);
        assertEquals(HttpStatus.UNAUTHORIZED, status("SALES_ORDER", 10));
    }

    private HttpStatus status(String type, long id) {
        return assertThrows(ResponseStatusException.class, () -> service.related(user, type, id)).getStatus();
    }

    private void link(RelatedDocLink link, long from, long to) {
        links.computeIfAbsent(link, key -> new ArrayList<>()).add(new long[] { from, to });
    }

    private static List<String> keys(List<RelatedItemVO> items) {
        return items.stream().map(item -> item.getItem().getTarget().getDocType() + ":"
                + item.getItem().getId() + ":" + item.getDepth()).collect(Collectors.toList());
    }

    private static BusinessDocumentRowVO row(SearchDocType type, Long id) {
        BusinessDocumentRowVO row = new BusinessDocumentRowVO();
        row.setDocType(type.name());
        row.setDocId(id);
        row.setDocNo("NO-" + id);
        row.setCreatedAt(Timestamp.valueOf("2026-12-10 10:00:00"));
        return row;
    }

    private void allow(SearchDocType... types) throws Exception {
        MenuTreeNodeVO module = new MenuTreeNodeVO();
        module.setName("모듈");
        List<MenuTreeNodeVO> children = new ArrayList<>();
        long menuId = 1L;
        for (SearchDocType type : types) {
            MenuTreeNodeVO node = new MenuTreeNodeVO();
            node.setMenuId(menuId++);
            node.setName(type.name());
            node.setPath(type.getReadMenuPath());
            MenuPermissionVO permission = new MenuPermissionVO();
            permission.setRead(true);
            node.setPermissions(permission);
            children.add(node);
        }
        module.setChildren(children);
        MyMenuResponseVO tree = new MyMenuResponseVO();
        tree.setMenus(Arrays.asList(module));
        when(menus.getMyMenuTree(anyLong(), anyString(), org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any())).thenReturn(tree);
    }
}
