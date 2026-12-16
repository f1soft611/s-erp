package egovframework.let.search;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import static org.junit.jupiter.api.Assertions.assertFalse;

import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.util.Arrays;
import java.util.Collections;
import java.util.Locale;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.MethodParameter;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;
import org.springframework.web.bind.support.WebDataBinderFactory;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.search.controller.UnifiedSearchApiController;
import egovframework.let.search.domain.model.SearchResponseVO;
import egovframework.let.search.domain.model.SearchGroupVO;
import egovframework.let.search.domain.model.SearchItemVO;
import egovframework.let.search.service.UnifiedSearchService;
import egovframework.let.search.service.impl.UnifiedSearchServiceImpl;
import egovframework.let.search.domain.model.FileRowVO;
import egovframework.let.search.domain.model.SearchDocType;
import egovframework.let.search.domain.model.SearchFileParent;
import egovframework.let.search.domain.repository.UnifiedSearchDAO;
import egovframework.let.groupware.approval.status.service.DocumentApprovalStatusService;
import egovframework.let.groupware.community.notice.domain.repository.NoticeBoardDAO;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;
import egovframework.let.system.menus.domain.model.MenuTreeNodeVO;
import egovframework.let.system.menus.domain.model.MyMenuResponseVO;
import egovframework.let.system.menus.service.SystemMenuService;

class UnifiedSearchApiControllerTest {
    private final UnifiedSearchService service = mock(UnifiedSearchService.class);
    private MockMvc mvc;
    private LoginVO user;

    @BeforeEach
    void setUp() {
        user = new LoginVO();
        user.setTenantId(4L);
        mvc = MockMvcBuilders.standaloneSetup(new UnifiedSearchApiController(new ResultVoHelper(), service))
                .setCustomArgumentResolvers(new HandlerMethodArgumentResolver() {
                    public boolean supportsParameter(MethodParameter parameter) {
                        return parameter.getParameterType() == LoginVO.class;
                    }
                    public Object resolveArgument(MethodParameter parameter, ModelAndViewContainer container,
                            NativeWebRequest request, WebDataBinderFactory binder) {
                        return user;
                    }
                }).build();
    }

    @Test
    void exposesBoundedDefaultSearchWithMetadataEnvelope() throws Exception {
        when(service.search(user, "검색", "ALL", 0, 5)).thenReturn(new SearchResponseVO(Collections.singletonList(
                new SearchGroupVO("MENU", Collections.singletonList(new SearchItemVO(2L, "MENU", "검색", "모듈", "/test")), 1, 0, 5))));

        mvc.perform(get("/api/v1/search").param("keyword", "검색"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.item.groups[0].items[0].path").value("/test"))
                .andExpect(jsonPath("$.result.item.groups[0].totalCount").value(1));
        verify(service).search(user, "검색", "ALL", 0, 5);
    }

    @Test
    void forwardsTypeAndPageButNotClientTenant() throws Exception {
        when(service.search(user, "공지", "NOTICE", 10, 10)).thenReturn(new SearchResponseVO(Collections.emptyList()));
        mvc.perform(get("/api/v1/search").param("keyword", "공지").param("type", "NOTICE")
                .param("offset", "10").param("limit", "10").param("tenantId", "999"))
                .andExpect(status().isOk());
        verify(service).search(user, "공지", "NOTICE", 10, 10);
    }

    /** 실제 서비스 구현을 사용하는 MockMvc. 협력 객체(DAO·메뉴·결재)만 목으로 둔다. */
    private MockMvc realServiceMvc(SystemMenuService menus, DocumentApprovalStatusService approvals,
            NoticeBoardDAO notices, UnifiedSearchDAO dao, LoginVO principal) {
        UnifiedSearchServiceImpl real = new UnifiedSearchServiceImpl(menus, approvals, notices, dao);
        return MockMvcBuilders.standaloneSetup(new UnifiedSearchApiController(new ResultVoHelper(), real))
                .setCustomArgumentResolvers(new HandlerMethodArgumentResolver() {
                    public boolean supportsParameter(MethodParameter parameter) {
                        return parameter.getParameterType() == LoginVO.class;
                    }
                    public Object resolveArgument(MethodParameter parameter, ModelAndViewContainer container,
                            NativeWebRequest request, WebDataBinderFactory binder) {
                        return principal;
                    }
                }).build();
    }

    private LoginVO loggedIn() {
        LoginVO login = new LoginVO();
        login.setTenantId(4L);
        login.setUniqId("9");
        login.setId("test-login");
        return login;
    }

    private MenuTreeNodeVO readableLeaf(Long id, String path) {
        MenuTreeNodeVO node = new MenuTreeNodeVO();
        node.setMenuId(id);
        node.setName("메뉴" + id);
        node.setPath(path);
        MenuPermissionVO permission = new MenuPermissionVO();
        permission.setRead(true);
        node.setPermissions(permission);
        return node;
    }

    private SystemMenuService menuServiceWith(MenuTreeNodeVO... leaves) throws Exception {
        SystemMenuService menus = mock(SystemMenuService.class);
        MenuTreeNodeVO module = new MenuTreeNodeVO();
        module.setMenuId(100L);
        module.setName("모듈");
        module.setChildren(Arrays.asList(leaves));
        MyMenuResponseVO tree = new MyMenuResponseVO();
        tree.setMenus(Collections.singletonList(module));
        when(menus.getMyMenuTree(any(), any(), any(), any())).thenReturn(tree);
        return menus;
    }

    private FileRowVO salesOrderFile() {
        FileRowVO row = new FileRowVO();
        row.setFileId(30L);
        row.setFileName("수주첨부.pdf");
        row.setOwnerType("SALES_ORDER");
        row.setOwnerId(7L);
        row.setUploadedBy("test-login");
        row.setParentType("SALES_ORDER");
        row.setParentId(7L);
        row.setParentVisible(true);
        row.setParentNo("SO-7");
        row.setCreatedAt(Timestamp.valueOf("2026-12-10 10:00:00"));
        return row;
    }

    private UnifiedSearchDAO daoReturning(FileRowVO... files) throws Exception {
        UnifiedSearchDAO dao = mock(UnifiedSearchDAO.class);
        when(dao.selectFiles(anyMap())).thenReturn(Arrays.asList(files));
        when(dao.selectFileCount(anyMap())).thenReturn((long) files.length);
        when(dao.selectBusinessDocuments(anyMap())).thenReturn(Collections.emptyList());
        when(dao.selectBusinessDocumentCount(anyMap())).thenReturn(0L);
        return dao;
    }

    @Test
    void fileTypeIsAcceptedAndResponseHasLabelButNoStorageLocation() throws Exception {
        UnifiedSearchDAO dao = daoReturning(salesOrderFile());
        MockMvc real = realServiceMvc(menuServiceWith(readableLeaf(3L, SearchDocType.SALES_ORDER.getReadMenuPath())),
                mock(DocumentApprovalStatusService.class), mock(NoticeBoardDAO.class), dao, loggedIn());

        String body = real.perform(get("/api/v1/search").param("keyword", "첨부").param("type", "FILE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.item.groups[0].type").value("FILE"))
                .andExpect(jsonPath("$.result.item.groups[0].items[0].title").value("수주첨부.pdf"))
                .andExpect(jsonPath("$.result.item.groups[0].items[0].docTypeLabel")
                        .value(SearchFileParent.fromOwnerType("SALES_ORDER").getLabel()))
                .andExpect(jsonPath("$.result.item.groups[0].items[0].path")
                        .value(SearchDocType.SALES_ORDER.getReadMenuPath()))
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);

        String lower = body.toLowerCase(Locale.ROOT);
        for (String forbidden : Arrays.asList("objectkey", "object_key", "filepath", "file_path", "bucket",
                "uploadedby", "test-login")) {
            assertFalse(lower.contains(forbidden), "응답에 노출되면 안 되는 값: " + forbidden);
        }
    }

    @Test
    void allTypeReturnsFourGroupsInFixedOrder() throws Exception {
        MockMvc real = realServiceMvc(menuServiceWith(readableLeaf(3L, "/other")),
                mock(DocumentApprovalStatusService.class), mock(NoticeBoardDAO.class), daoReturning(), loggedIn());

        real.perform(get("/api/v1/search").param("keyword", "검색"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.item.groups.length()").value(4))
                .andExpect(jsonPath("$.result.item.groups[0].type").value("MENU"))
                .andExpect(jsonPath("$.result.item.groups[1].type").value("DOCUMENT"))
                .andExpect(jsonPath("$.result.item.groups[2].type").value("NOTICE"))
                .andExpect(jsonPath("$.result.item.groups[3].type").value("FILE"));
    }

    @Test
    void unknownTypeAndShortKeywordForFileAreBadRequestWithoutQuerying() throws Exception {
        UnifiedSearchDAO dao = daoReturning();
        SystemMenuService menus = menuServiceWith(readableLeaf(3L, "/other"));
        MockMvc real = realServiceMvc(menus, mock(DocumentApprovalStatusService.class),
                mock(NoticeBoardDAO.class), dao, loggedIn());

        real.perform(get("/api/v1/search").param("keyword", "검색").param("type", "FOO"))
                .andExpect(status().isBadRequest());
        real.perform(get("/api/v1/search").param("keyword", "검").param("type", "FILE"))
                .andExpect(status().isBadRequest());
        real.perform(get("/api/v1/search").param("keyword", "검색").param("type", "file"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(dao, menus);
    }

    @Test
    void unauthenticatedFileSearchIsUnauthorizedWithoutQuerying() throws Exception {
        UnifiedSearchDAO dao = daoReturning();
        MockMvc real = realServiceMvc(menuServiceWith(), mock(DocumentApprovalStatusService.class),
                mock(NoticeBoardDAO.class), dao, null);

        real.perform(get("/api/v1/search").param("keyword", "검색").param("type", "FILE"))
                .andExpect(status().isUnauthorized());
        verifyNoInteractions(dao);
    }

    @Test
    void rejectsMissingKeywordAndInvalidPageSyntax() throws Exception {
        mvc.perform(get("/api/v1/search")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/search").param("keyword", "공지").param("offset", "x"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(service);
    }
}
