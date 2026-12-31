package egovframework.let.search;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.approval.domain.model.DocumentApprovalListPageVO;
import egovframework.let.groupware.approval.domain.model.DocumentApprovalListQueryVO;
import egovframework.let.groupware.approval.domain.model.DocumentApprovalStatusListItemVO;
import egovframework.let.groupware.approval.status.service.DocumentApprovalStatusService;
import egovframework.let.groupware.community.notice.domain.model.NoticeBoardPostVO;
import egovframework.let.groupware.community.notice.domain.repository.NoticeBoardDAO;
import egovframework.let.search.domain.model.CommentMatchVO;
import egovframework.let.search.service.impl.UnifiedSearchServiceImpl;
import egovframework.let.search.domain.model.BusinessDocumentRowVO;
import egovframework.let.search.domain.model.FileRowVO;
import egovframework.let.search.domain.model.SearchDocType;
import egovframework.let.search.domain.model.SearchFileParent;
import egovframework.let.search.domain.model.SearchGroupVO;
import egovframework.let.search.domain.model.SearchItemVO;
import egovframework.let.search.domain.model.SearchResponseVO;
import egovframework.let.search.domain.repository.UnifiedSearchDAO;
import egovframework.let.system.menus.domain.model.*;
import egovframework.let.system.menus.service.SystemMenuService;

class UnifiedSearchServiceTest {
    private final SystemMenuService menus = mock(SystemMenuService.class);
    private final DocumentApprovalStatusService documents = mock(DocumentApprovalStatusService.class);
    private final NoticeBoardDAO notices = mock(NoticeBoardDAO.class);
    private final UnifiedSearchDAO searchDAO = mock(UnifiedSearchDAO.class);
    private final UnifiedSearchServiceImpl service =
            new UnifiedSearchServiceImpl(menus, documents, notices, searchDAO);
    private LoginVO user;

    @BeforeEach
    void setUp() {
        user = new LoginVO();
        user.setTenantId(4L);
        user.setUniqId("9");
        user.setId("test-login");
    }

    @Test
    void onlySearchesReadableInternalLeafMenusAndPaginates() throws Exception {
        MenuTreeNodeVO parent = menu(1L, "그룹", "/group", true);
        parent.setChildren(Collections.unmodifiableList(Arrays.asList(menu(2L, "문서", "/docs", true),
                menu(3L, "문서 숨김", "/hidden", false),
                menu(4L, "문서 외부", "//example.test", true),
                menu(5L, "문서 작성", "/docs/write", true))));
        tree(parent);

        SearchGroupVO page = service.search(user, " 문서 ", "MENU", 1, 1).getGroups().get(0);

        assertEquals(2L, page.getTotalCount());
        assertEquals("/docs/write", page.getItems().get(0).getPath());
        assertTrue(page.getItems().get(0).getDescription().contains("그룹"));
        verifyNoInteractions(documents, notices);
    }

    @Test
    void doesNotQueryDomainsWithoutReadableDestinationMenu() throws Exception {
        tree(menu(2L, "문서", "/groupware/doc/write", false),
                menu(3L, "공지", "/groupware/community/notice", false));

        when(searchDAO.selectFiles(anyMap())).thenReturn(Collections.emptyList());
        when(searchDAO.selectFileCount(anyMap())).thenReturn(0L);

        SearchResponseVO result = service.search(user, "검색", "ALL", 0, 5);

        assertEquals(Arrays.asList("MENU", "DOCUMENT", "NOTICE", "FILE"),
                result.getGroups().stream().map(SearchGroupVO::getType).collect(Collectors.toList()));
        assertTrue(result.getGroups().stream().allMatch(group -> group.getTotalCount() == 0));
        verifyNoInteractions(documents, notices);
        verify(searchDAO, never()).selectBusinessDocuments(anyMap());
        verify(searchDAO, never()).selectBusinessDocumentCount(anyMap());
        // 파일은 내가 올린 파일(a)만으로도 노출되므로 메뉴 권한이 없어도 조회하되 부모 규칙은 비어 있다.
        assertEquals(Collections.emptyList(), fileParams().get("ownerRules"));
    }

    @Test
    void fileSearchReturnsOwnUploadsAndFilesOfVisibleParents() throws Exception {
        tree(menu(2L, "문서", "/groupware/doc/write", true),
                menu(3L, "수주현황", SearchDocType.SALES_ORDER.getReadMenuPath(), true));
        FileRowVO own = file(31L, "내파일.xlsx", "DRAFTING_WORK_TEMPLATE", "DRAFTING_WORK_TEMPLATE", 1L, false, null);
        FileRowVO order = file(30L, "수주첨부.pdf", "SALES_ORDER", "SALES_ORDER", 7L, true, "SO-7");
        FileRowVO approval = file(29L, "결재첨부.pdf", "APPROVAL_COMMENT", "APPROVAL", 18L, true, "DOC-18");
        when(searchDAO.selectFiles(anyMap())).thenReturn(Arrays.asList(own, order, approval));
        when(searchDAO.selectFileCount(anyMap())).thenReturn(3L);

        SearchGroupVO group = service.search(user, "첨부", "FILE", 0, 5).getGroups().get(0);

        assertEquals("FILE", group.getType());
        assertEquals(3L, group.getTotalCount());
        assertEquals(Arrays.asList("내파일.xlsx", "수주첨부.pdf", "결재첨부.pdf"),
                group.getItems().stream().map(SearchItemVO::getTitle).collect(Collectors.toList()));
        assertEquals(Arrays.asList("", SearchDocType.SALES_ORDER.getReadMenuPath(), "/groupware/doc/write?approvalId=18"),
                group.getItems().stream().map(SearchItemVO::getPath).collect(Collectors.toList()));
        Map<String, Object> params = fileParams();
        assertEquals(Arrays.asList("APPROVAL", "SALES_ORDER"), ownerTypes(params));
        assertEquals("test-login", params.get("loginCode"));
        assertEquals("test-login", params.get("drafterId"));
        assertEquals("9", params.get("participantUserId"));
        verifyNoInteractions(documents, notices);
    }

    @Test
    void fileOfParentWithoutReadMenuIsHidden() throws Exception {
        tree(menu(3L, "수주현황", SearchDocType.SALES_ORDER.getReadMenuPath(), false));
        // SQL 은 수주 규칙 없이 (a) 조건으로만 내가 올린 수주 첨부를 돌려준다.
        FileRowVO own = file(30L, "수주첨부.pdf", "SALES_ORDER", "SALES_ORDER", 7L, false, null);
        when(searchDAO.selectFiles(anyMap())).thenReturn(Collections.singletonList(own));
        when(searchDAO.selectFileCount(anyMap())).thenReturn(1L);

        SearchItemVO item = service.search(user, "첨부", "FILE", 0, 5).getGroups().get(0).getItems().get(0);

        assertEquals(Collections.emptyList(), ownerTypes(fileParams()));
        assertEquals("수주첨부.pdf", item.getTitle());
        assertEquals("", item.getPath());
        assertEquals("2026-12-10", item.getDescription());
    }

    @Test
    void fileWithUnmappedOwnerTypeShowsOnlyIfUploadedByMeWithoutNavigation() throws Exception {
        tree(menu(2L, "문서", "/groupware/doc/write", true),
                menu(3L, "공지", "/groupware/community/notice", true),
                menu(4L, "수주현황", SearchDocType.SALES_ORDER.getReadMenuPath(), true));
        // 매핑이 없는 종류는 SQL 이 부모 판정을 하지 않으므로 parentVisible 이 true 로 와도 이동시키지 않는다.
        FileRowVO template = file(40L, "양식.docx", "DRAFTING_WORK_TEMPLATE", "DRAFTING_WORK_TEMPLATE", 2L, true, "X-1");
        when(searchDAO.selectFiles(anyMap())).thenReturn(Collections.singletonList(template));
        when(searchDAO.selectFileCount(anyMap())).thenReturn(1L);

        SearchItemVO item = service.search(user, "양식", "FILE", 0, 5).getGroups().get(0).getItems().get(0);

        assertFalse(ownerTypes(fileParams()).contains("DRAFTING_WORK_TEMPLATE"));
        assertEquals("", item.getPath());
        assertNull(item.getDocTypeLabel());
        assertEquals("2026-12-10", item.getDescription());
    }

    @Test
    void noticeFilesFollowNoticeMenuRead() throws Exception {
        tree(menu(3L, "공지", "/groupware/community/notice", true));
        FileRowVO notice = file(50L, "공지첨부.hwp", "NOTICE_COMMENT", "NOTICE", 20L, true, "NT-20");
        when(searchDAO.selectFiles(anyMap())).thenReturn(Collections.singletonList(notice));
        when(searchDAO.selectFileCount(anyMap())).thenReturn(1L);

        SearchItemVO item = service.search(user, "공지", "FILE", 0, 5).getGroups().get(0).getItems().get(0);

        assertEquals(Collections.singletonList("NOTICE"), ownerTypes(fileParams()));
        assertEquals("/groupware/community/notice?dashboardPostId=20", item.getPath());
        assertEquals("공지사항", item.getDocTypeLabel());

        reset(searchDAO);
        tree(menu(3L, "공지", "/groupware/community/notice", false));
        when(searchDAO.selectFiles(anyMap())).thenReturn(Collections.emptyList());
        when(searchDAO.selectFileCount(anyMap())).thenReturn(0L);
        service.search(user, "공지", "FILE", 0, 5);
        assertEquals(Collections.emptyList(), ownerTypes(fileParams()));
    }

    @Test
    void fileItemMapsNameLabelDescriptionAndPath() throws Exception {
        tree(menu(2L, "문서", "/groupware/doc/write", true),
                menu(3L, "자료실", SearchDocType.BOARD_ARCHIVE.getReadMenuPath(), true));
        FileRowVO approval = file(29L, "결재첨부.pdf", "APPROVAL_COMMENT", "APPROVAL", 18L, true, "DOC-18");
        FileRowVO archive = file(28L, "자료.zip", "ARCHIVE", "ARCHIVE", 5L, true, null);
        when(searchDAO.selectFiles(anyMap())).thenReturn(Arrays.asList(approval, archive));
        when(searchDAO.selectFileCount(anyMap())).thenReturn(2L);

        List<SearchItemVO> items = service.search(user, "첨부", "FILE", 0, 5).getGroups().get(0).getItems();

        SearchItemVO first = items.get(0);
        assertEquals(29L, first.getId());
        assertEquals("FILE", first.getType());
        assertEquals("결재첨부.pdf", first.getTitle());
        assertEquals("전자결재 문서", first.getDocTypeLabel());
        assertEquals("2026-12-10 · DOC-18", first.getDescription());
        assertEquals("/groupware/doc/write?approvalId=18", first.getPath());
        SearchItemVO second = items.get(1);
        assertEquals("자료실", second.getDocTypeLabel());
        assertEquals("2026-12-10", second.getDescription());
        assertEquals(SearchDocType.BOARD_ARCHIVE.getReadMenuPath(), second.getPath());
        for (Class<?> type : Arrays.<Class<?>>asList(SearchItemVO.class, FileRowVO.class)) {
            for (java.lang.reflect.Method method : type.getMethods()) {
                String name = method.getName().toLowerCase(java.util.Locale.ROOT);
                assertFalse(name.contains("objectkey") || name.contains("bucket") || name.contains("filepath")
                        || name.contains("storage"), type.getSimpleName() + "." + method.getName());
            }
        }
    }

    @Test
    void fileTotalCountMatchesVisibleRowsAndOtherTenantNeverCounted() throws Exception {
        tree(menu(3L, "수주현황", SearchDocType.SALES_ORDER.getReadMenuPath(), true));
        when(searchDAO.selectFiles(anyMap())).thenReturn(Collections.singletonList(
                file(30L, "수주첨부.pdf", "SALES_ORDER", "SALES_ORDER", 7L, true, "SO-7")));
        when(searchDAO.selectFileCount(anyMap())).thenReturn(6L);

        SearchGroupVO group = service.search(user, " 50% ", "FILE", 5, 1).getGroups().get(0);

        assertEquals(6L, group.getTotalCount());
        Map<String, Object> list = fileParams();
        Map<String, Object> count = fileCountParams();
        for (Map<String, Object> params : Arrays.asList(list, count)) {
            assertEquals(4L, params.get("tenantId"));
            assertEquals("50\\%", params.get("keyword"));
            assertEquals("test-login", params.get("loginCode"));
            assertEquals("9", params.get("userId"));
        }
        assertEquals(5, list.get("firstIndex"));
        assertEquals(1, list.get("recordCountPerPage"));
        assertEquals(ownerTypes(list), ownerTypes(count));
    }

    @Test
    void fileDescriptionHasUploadDateAndParentNoButNeverUploaderLoginCode() throws Exception {
        tree(menu(3L, "수주현황", SearchDocType.SALES_ORDER.getReadMenuPath(), true));
        FileRowVO row = file(30L, "수주첨부.pdf", "SALES_ORDER", "SALES_ORDER", 7L, true, "SO-7");
        row.setUploadedBy("uploader-code-77");
        when(searchDAO.selectFiles(anyMap())).thenReturn(Collections.singletonList(row));
        when(searchDAO.selectFileCount(anyMap())).thenReturn(1L);

        SearchItemVO item = service.search(user, "첨부", "FILE", 0, 5).getGroups().get(0).getItems().get(0);

        assertEquals("2026-12-10 · SO-7", item.getDescription());
        for (String text : Arrays.asList(item.getTitle(), item.getDescription(), item.getPath(),
                item.getDocTypeLabel())) {
            assertFalse(text != null && text.contains("uploader-code-77"));
        }
    }

    @Test
    void rejectsUniqIdThatCouldOverflowBigintBeforeQuerying() {
        user.setUniqId("1234567890123456789");
        assertEquals(HttpStatus.UNAUTHORIZED, assertThrows(ResponseStatusException.class,
                () -> service.search(user, "검색", "FILE", 0, 5)).getStatus());
        verifyNoInteractions(menus, documents, notices, searchDAO);
    }

    @Test
    void acceptsEighteenDigitUniqId() throws Exception {
        user.setUniqId("123456789012345678");
        tree(menu(3L, "수주현황", SearchDocType.SALES_ORDER.getReadMenuPath(), true));
        when(searchDAO.selectFiles(anyMap())).thenReturn(Collections.emptyList());
        when(searchDAO.selectFileCount(anyMap())).thenReturn(0L);
        service.search(user, "검색", "FILE", 0, 5);
        assertEquals("123456789012345678", fileParams().get("userId"));
    }

    @Test
    void fileDaoNullResultIsFailure() throws Exception {
        tree(menu(3L, "수주현황", SearchDocType.SALES_ORDER.getReadMenuPath(), true));
        when(searchDAO.selectFiles(anyMap())).thenReturn(null);
        when(searchDAO.selectFileCount(anyMap())).thenReturn(0L);
        assertThrows(IllegalStateException.class, () -> service.search(user, "첨부", "FILE", 0, 5));
    }

    @Test
    void reusesRelatedDocumentSearchWithAuthenticatedPrincipalAndBoundedPage() throws Exception {
        tree(menu(2L, "문서", "/groupware/doc/write", true));
        DocumentApprovalStatusListItemVO item = new DocumentApprovalStatusListItemVO();
        item.setElectronicApprovalId(18L);
        item.setTitle("검색 문서");
        item.setDocumentNo("DOC-18");
        DocumentApprovalListPageVO page = new DocumentApprovalListPageVO();
        page.setResultList(Collections.singletonList(item));
        page.setTotalRowCount(12L);
        when(documents.searchDocuments(eq(user), eq("ALL"), any())).thenReturn(page);

        SearchGroupVO group = service.search(user, "검색", "DOCUMENT", 0, 5).getGroups().get(0);

        assertEquals(12L, group.getTotalCount());
        assertEquals("/groupware/doc/write?approvalId=18", group.getItems().get(0).getPath());
        ArgumentCaptor<DocumentApprovalListQueryVO> query = ArgumentCaptor.forClass(DocumentApprovalListQueryVO.class);
        verify(documents).searchDocuments(eq(user), eq("ALL"), query.capture());
        assertEquals(0, query.getValue().getOffset());
        assertEquals(5, query.getValue().getLimit());
        assertEquals("updatedAt", query.getValue().getSortField());
        assertEquals("DESC", query.getValue().getSortDirection());
        assertEquals("검색", query.getValue().getKeyword());
        verifyNoInteractions(notices);
        verify(searchDAO, never()).selectBusinessDocuments(anyMap());
    }

    @Test
    @SuppressWarnings("unchecked")
    void scopesNoticeQueryAndReturnsOnlySearchMetadata() throws Exception {
        tree(menu(2L, "공지", "/groupware/community/notice", true));
        NoticeBoardPostVO post = new NoticeBoardPostVO();
        post.setPostId(20L);
        post.setTitle("검색 공지");
        when(notices.selectNoticePostList(anyMap())).thenReturn(Collections.singletonList(post));
        when(notices.selectNoticePostCount(anyMap())).thenReturn(1L);

        SearchGroupVO group = service.search(user, "검색", "NOTICE", 0, 5).getGroups().get(0);

        assertEquals("/groupware/community/notice?dashboardPostId=20", group.getItems().get(0).getPath());
        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(notices).selectNoticePostList(params.capture());
        assertEquals(4L, params.getValue().get("tenantId"));
        assertEquals("NOTICE", params.getValue().get("boardTypeCode"));
        assertEquals(5, params.getValue().get("recordCountPerPage"));
        assertEquals("검색", params.getValue().get("keyword"));
    }

    @Test
    void rejectsInvalidInputAndUnauthenticatedRequestsBeforeQuerying() {
        assertEquals(HttpStatus.UNAUTHORIZED,
                assertThrows(ResponseStatusException.class,
                        () -> service.search(null, "검색", "ALL", 0, 5)).getStatus());
        assertThrows(ResponseStatusException.class, () -> service.search(user, " ", "ALL", 0, 5));
        assertThrows(ResponseStatusException.class, () -> service.search(user,
                String.join("", Collections.nCopies(101, "a")), "ALL", 0, 5));
        assertThrows(ResponseStatusException.class, () -> service.search(user, "검색", "OTHER", 0, 5));
        assertThrows(ResponseStatusException.class, () -> service.search(user, "검색", "ALL", 1, 5));
        assertThrows(ResponseStatusException.class, () -> service.search(user, "검색", "MENU", -1, 5));
        assertThrows(ResponseStatusException.class, () -> service.search(user, "검색", "MENU", 0, 21));
        verifyNoInteractions(menus, documents, notices, searchDAO);
    }

    @Test
    void rejectsUnicodeWhitespaceLoginBeforeQuerying() {
        user.setId("\u2003\t");
        assertEquals(HttpStatus.UNAUTHORIZED,
                assertThrows(ResponseStatusException.class,
                        () -> service.search(user, "검색", "ALL", 0, 5)).getStatus());
        verifyNoInteractions(menus, documents, notices);
    }

    @Test
    void omitsUnicodeWhitespaceFromDocumentDescription() throws Exception {
        tree(menu(2L, "문서", "/groupware/doc/write", true));
        DocumentApprovalStatusListItemVO item = new DocumentApprovalStatusListItemVO();
        item.setElectronicApprovalId(18L);
        item.setTitle("검색 문서");
        item.setDocumentNo("\u2003");
        item.setDrafterName("작성자");
        DocumentApprovalListPageVO page = new DocumentApprovalListPageVO();
        page.setResultList(Collections.singletonList(item));
        page.setTotalRowCount(1L);
        when(documents.searchDocuments(eq(user), eq("ALL"), any())).thenReturn(page);

        assertEquals("작성자", service.search(user, "검색", "DOCUMENT", 0, 5)
                .getGroups().get(0).getItems().get(0).getDescription());
    }

    @Test
    void doesNotTurnDomainFailureIntoEmptySuccess() throws Exception {
        tree(menu(2L, "문서", "/groupware/doc/write", true));
        when(documents.searchDocuments(any(), anyString(), any())).thenThrow(new IllegalStateException("unavailable"));
        assertThrows(IllegalStateException.class, () -> service.search(user, "검색", "ALL", 0, 5));
    }

    @Test
    @SuppressWarnings("unchecked")
    void businessDocumentsOnlyFromReadableTypes() throws Exception {
        tree(menu(2L, "수주현황", SearchDocType.SALES_ORDER.getReadMenuPath(), true),
                menu(3L, "견적현황", SearchDocType.SALES_QUOTATION.getReadMenuPath(), false));
        when(searchDAO.selectBusinessDocuments(anyMap())).thenReturn(Collections.emptyList());
        when(searchDAO.selectBusinessDocumentCount(anyMap())).thenReturn(0L);

        service.search(user, "검색", "DOCUMENT", 0, 5);

        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(searchDAO).selectBusinessDocuments(params.capture());
        assertEquals(Collections.singletonList(SearchDocType.SALES_ORDER), params.getValue().get("types"));
        verifyNoInteractions(documents);
    }

    @Test
    void noReadableBusinessTypesSkipsDaoQuery() throws Exception {
        tree(menu(2L, "문서", "/groupware/doc/write", true),
                menu(3L, "수주현황", SearchDocType.SALES_ORDER.getReadMenuPath(), false));
        DocumentApprovalListPageVO page = new DocumentApprovalListPageVO();
        page.setResultList(Collections.emptyList());
        page.setTotalRowCount(0L);
        when(documents.searchDocuments(eq(user), eq("ALL"), any())).thenReturn(page);

        SearchGroupVO group = service.search(user, "검색", "DOCUMENT", 0, 5).getGroups().get(0);

        assertEquals(0L, group.getTotalCount());
        verify(documents).searchDocuments(eq(user), eq("ALL"), any());
        verify(searchDAO, never()).selectBusinessDocuments(anyMap());
        verify(searchDAO, never()).selectBusinessDocumentCount(anyMap());
    }

    @Test
    void noReadableApprovalSkipsApprovalButSearchesBusiness() throws Exception {
        tree(menu(2L, "문서", "/groupware/doc/write", false),
                menu(3L, "수주현황", SearchDocType.SALES_ORDER.getReadMenuPath(), true));
        when(searchDAO.selectBusinessDocuments(anyMap())).thenReturn(Collections.singletonList(
                row(SearchDocType.SALES_ORDER, 7L, "SO-7", "2026-12-10 10:00:00")));
        when(searchDAO.selectBusinessDocumentCount(anyMap())).thenReturn(1L);

        SearchGroupVO group = service.search(user, "검색", "DOCUMENT", 0, 5).getGroups().get(0);

        assertEquals(1L, group.getTotalCount());
        assertEquals("SO-7", group.getItems().get(0).getTitle());
        verifyNoInteractions(documents);
    }

    @Test
    @SuppressWarnings("unchecked")
    void mergesApprovalAndBusinessByLatestFirstAndPagesStably() throws Exception {
        tree(menu(2L, "문서", "/groupware/doc/write", true),
                menu(3L, "수주현황", SearchDocType.SALES_ORDER.getReadMenuPath(), true),
                menu(4L, "견적현황", SearchDocType.SALES_QUOTATION.getReadMenuPath(), true));
        // 각 소스는 자신의 SQL 정렬 순서로 반환한다.
        final List<DocumentApprovalStatusListItemVO> approvals = Arrays.asList(
                approval(5L, "결재A", "2026-12-10 10:00:00"), approval(3L, "결재B", "2026-12-10 09:00:00"));
        final List<BusinessDocumentRowVO> rows = Arrays.asList(
                row(SearchDocType.SALES_ORDER, 8L, "SO-8", "2026-12-10 10:00:00"),
                row(SearchDocType.SALES_ORDER, 7L, "SO-7", "2026-12-10 10:00:00"),
                row(SearchDocType.SALES_QUOTATION, 9L, "SQ-9", "2026-12-10 10:00:00"));
        when(documents.searchDocuments(eq(user), eq("ALL"), any())).thenAnswer(invocation -> {
            DocumentApprovalListQueryVO query = invocation.getArgument(2);
            DocumentApprovalListPageVO page = new DocumentApprovalListPageVO();
            page.setResultList(new ArrayList<>(approvals.stream().skip(query.getOffset())
                    .limit(query.getLimit()).collect(Collectors.toList())));
            page.setTotalRowCount(approvals.size());
            return page;
        });
        when(searchDAO.selectBusinessDocuments(anyMap())).thenAnswer(invocation -> {
            Map<String, Object> params = invocation.getArgument(0);
            return rows.stream().skip((Integer) params.get("firstIndex"))
                    .limit((Integer) params.get("recordCountPerPage")).collect(Collectors.toList());
        });
        when(searchDAO.selectBusinessDocumentCount(anyMap())).thenReturn((long) rows.size());

        List<String> titles = new ArrayList<>();
        for (int offset = 0; offset < 6; offset += 2) {
            SearchGroupVO group = service.search(user, "검색", "DOCUMENT", offset, 2).getGroups().get(0);
            assertEquals(5L, group.getTotalCount());
            group.getItems().forEach(item -> titles.add(item.getTitle()));
        }

        assertEquals(Arrays.asList("결재A", "SO-8", "SO-7", "SQ-9", "결재B"), titles);
        ArgumentCaptor<DocumentApprovalListQueryVO> query = ArgumentCaptor.forClass(DocumentApprovalListQueryVO.class);
        verify(documents, times(3)).searchDocuments(eq(user), eq("ALL"), query.capture());
        assertEquals(0, query.getValue().getOffset());
        assertEquals(6, query.getValue().getLimit());
        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(searchDAO, times(3)).selectBusinessDocuments(params.capture());
        assertEquals(0, params.getValue().get("firstIndex"));
        assertEquals(6, params.getValue().get("recordCountPerPage"));
        assertEquals(Arrays.asList(SearchDocType.SALES_ORDER, SearchDocType.SALES_QUOTATION),
                params.getValue().get("types"));
    }

    @Test
    void approvalWindowBeyondServiceCapIsFetchedInChunks() throws Exception {
        tree(menu(2L, "문서", "/groupware/doc/write", true));
        final List<DocumentApprovalStatusListItemVO> approvals = new ArrayList<>();
        long base = Timestamp.valueOf("2026-12-10 10:00:00").getTime();
        for (int i = 0; i < 250; i++) {
            DocumentApprovalStatusListItemVO item = approval(1000L - i, "결재" + i, null);
            item.setUpdatedAt(new Date(base - i * 1000L));
            approvals.add(item);
        }
        when(documents.searchDocuments(eq(user), eq("ALL"), any())).thenAnswer(invocation -> {
            DocumentApprovalListQueryVO query = invocation.getArgument(2);
            assertTrue(query.getLimit() <= 200);
            DocumentApprovalListPageVO page = new DocumentApprovalListPageVO();
            page.setResultList(approvals.stream().skip(query.getOffset())
                    .limit(query.getLimit()).collect(Collectors.toList()));
            page.setTotalRowCount(approvals.size());
            return page;
        });

        SearchGroupVO group = service.search(user, "검색", "DOCUMENT", 240, 5).getGroups().get(0);

        assertEquals(250L, group.getTotalCount());
        assertEquals(Arrays.asList("결재240", "결재241", "결재242", "결재243", "결재244"),
                group.getItems().stream().map(SearchItemVO::getTitle).collect(Collectors.toList()));
        ArgumentCaptor<DocumentApprovalListQueryVO> query = ArgumentCaptor.forClass(DocumentApprovalListQueryVO.class);
        verify(documents, times(2)).searchDocuments(eq(user), eq("ALL"), query.capture());
        assertEquals(0, query.getAllValues().get(0).getOffset());
        assertEquals(200, query.getAllValues().get(0).getLimit());
        assertEquals(200, query.getAllValues().get(1).getOffset());
        assertEquals(45, query.getAllValues().get(1).getLimit());
    }

    @Test
    void businessItemShowsDocNoTitleLabelAndStatusPath() throws Exception {
        tree(menu(3L, "수주현황", SearchDocType.SALES_ORDER.getReadMenuPath(), true));
        BusinessDocumentRowVO row = row(SearchDocType.SALES_ORDER, 7L, "SO-7", "2026-12-10 10:00:00");
        row.setPartnerName("거래처A");
        row.setRemark("가나다라마바사아자차카타파하가나다라마바사아자차카타파하가나다라마바사");
        when(searchDAO.selectBusinessDocuments(anyMap())).thenReturn(Collections.singletonList(row));
        when(searchDAO.selectBusinessDocumentCount(anyMap())).thenReturn(1L);

        SearchItemVO item = service.search(user, "검색", "DOCUMENT", 0, 5).getGroups().get(0).getItems().get(0);

        assertEquals(7L, item.getId());
        assertEquals("DOCUMENT", item.getType());
        assertEquals("SO-7", item.getTitle());
        assertEquals("수주", item.getDocTypeLabel());
        assertEquals("2026-12-10 · 거래처A · 가나다라마바사아자차카타파하가나다라마바사아자차카타파하가나…",
                item.getDescription());
        assertEquals(SearchDocType.SALES_ORDER.getReadMenuPath(), item.getPath());
    }

    @Test
    void businessItemSkipsBlankPartnerAndRemark() throws Exception {
        tree(menu(3L, "수주현황", SearchDocType.SALES_ORDER.getReadMenuPath(), true));
        BusinessDocumentRowVO row = row(SearchDocType.SALES_ORDER, 7L, "SO-7", "2026-12-10 10:00:00");
        row.setPartnerName(" ");
        row.setRemark(null);
        when(searchDAO.selectBusinessDocuments(anyMap())).thenReturn(Collections.singletonList(row));
        when(searchDAO.selectBusinessDocumentCount(anyMap())).thenReturn(1L);

        assertEquals("2026-12-10", service.search(user, "검색", "DOCUMENT", 0, 5)
                .getGroups().get(0).getItems().get(0).getDescription());
    }

    @Test
    void approvalItemKeepsTitleAndLabelsAsApproval() throws Exception {
        tree(menu(2L, "문서", "/groupware/doc/write", true));
        DocumentApprovalStatusListItemVO item = approval(18L, "검색 문서", "2026-12-10 10:00:00");
        item.setDocumentNo("DOC-18");
        item.setDrafterName("작성자");
        DocumentApprovalListPageVO page = new DocumentApprovalListPageVO();
        page.setResultList(Collections.singletonList(item));
        page.setTotalRowCount(1L);
        when(documents.searchDocuments(eq(user), eq("ALL"), any())).thenReturn(page);

        SearchItemVO result = service.search(user, "검색", "DOCUMENT", 0, 5).getGroups().get(0).getItems().get(0);

        assertEquals("검색 문서", result.getTitle());
        assertEquals("전자결재 문서", result.getDocTypeLabel());
        assertEquals("DOC-18 · 작성자", result.getDescription());
        assertEquals("/groupware/doc/write?approvalId=18", result.getPath());
    }

    @Test
    @SuppressWarnings("unchecked")
    void passesLoginCodeAndTenantFromPrincipal() throws Exception {
        tree(menu(3L, "수주현황", SearchDocType.SALES_ORDER.getReadMenuPath(), true));
        when(searchDAO.selectBusinessDocuments(anyMap())).thenReturn(Collections.emptyList());
        when(searchDAO.selectBusinessDocumentCount(anyMap())).thenReturn(0L);

        service.search(user, " 50% ", "DOCUMENT", 0, 5);

        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(searchDAO).selectBusinessDocuments(params.capture());
        assertEquals("test-login", params.getValue().get("loginCode"));
        // 작업표준서 작성자(created_by bigint)는 사용자 ID(uniqId)로 비교한다.
        assertEquals("9", params.getValue().get("userId"));
        assertEquals(4L, params.getValue().get("tenantId"));
        assertEquals("50\\%", params.getValue().get("keyword"));
        verify(searchDAO).selectBusinessDocumentCount(params.capture());
        assertEquals("50\\%", params.getValue().get("keyword"));
    }

    @Test
    @SuppressWarnings("unchecked")
    void numericLoginCodeIsTreatedAsString() throws Exception {
        user.setId("12345");
        tree(menu(3L, "수주현황", SearchDocType.SALES_ORDER.getReadMenuPath(), true));
        when(searchDAO.selectBusinessDocuments(anyMap())).thenReturn(Collections.emptyList());
        when(searchDAO.selectBusinessDocumentCount(anyMap())).thenReturn(0L);

        service.search(user, "검색", "DOCUMENT", 0, 5);

        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(searchDAO).selectBusinessDocuments(params.capture());
        assertEquals("12345", params.getValue().get("loginCode"));
        assertTrue(params.getValue().get("loginCode") instanceof String);
    }

    @Test
    void worksPostShowsTitleRoomAndNumberAndRoomResultIsLabelled() throws Exception {
        tree(menu(3L, "협업공간", SearchDocType.WORKSPACE_POST.getReadMenuPath(), true));
        BusinessDocumentRowVO post = row(SearchDocType.WORKSPACE_POST, 5L, "WS-5", "2026-12-10 10:00:00");
        post.setTitle("검색 회의록");
        post.setContextName("개발방");
        BusinessDocumentRowVO room = row(SearchDocType.WORKSPACE_POST, 8L, null, "2026-12-09 10:00:00");
        room.setDocType("WORKSPACE_ROOM");
        room.setTitle("검색방");
        when(searchDAO.selectBusinessDocuments(anyMap())).thenReturn(Arrays.asList(post, room));
        when(searchDAO.selectBusinessDocumentCount(anyMap())).thenReturn(2L);

        List<SearchItemVO> items = service.search(user, "검색", "DOCUMENT", 0, 5).getGroups().get(0).getItems();

        assertEquals("검색 회의록", items.get(0).getTitle());
        assertEquals("2026-12-10 · 개발방 · WS-5", items.get(0).getDescription());
        assertEquals("WORKSPACE_POST", items.get(0).getTarget().getDocType());
        assertEquals("검색방", items.get(1).getTitle());
        assertEquals("Works 협업방", items.get(1).getDocTypeLabel());
        assertEquals("WORKSPACE_ROOM", items.get(1).getTarget().getDocType());
        assertEquals(Long.valueOf(8L), items.get(1).getTarget().getId());
    }

    @Test
    void businessItemCarriesParentIdAndOpenDate() throws Exception {
        tree(menu(3L, "출고", SearchDocType.PURCHASE_OUTBOUND.getReadMenuPath(), true));
        BusinessDocumentRowVO row = row(SearchDocType.PURCHASE_OUTBOUND, 7L, "OUT-7", "2026-12-10 10:00:00");
        row.setParentId(3L);
        row.setOpenDate("2026-12-01");
        when(searchDAO.selectBusinessDocuments(anyMap())).thenReturn(Collections.singletonList(row));
        when(searchDAO.selectBusinessDocumentCount(anyMap())).thenReturn(1L);

        SearchItemVO item = service.search(user, "검색", "DOCUMENT", 0, 5).getGroups().get(0).getItems().get(0);

        assertEquals("PURCHASE_OUTBOUND", item.getTarget().getDocType());
        assertEquals(Long.valueOf(7L), item.getTarget().getId());
        assertEquals(Long.valueOf(3L), item.getTarget().getParentId());
        assertEquals("2026-12-01", item.getTarget().getOpenDate());
    }

    @Test
    void fileOfBusinessDocumentTargetsItsParent() throws Exception {
        tree(menu(3L, "수주현황", SearchDocType.SALES_ORDER.getReadMenuPath(), true));
        when(searchDAO.selectFiles(anyMap())).thenReturn(Collections.singletonList(
                file(30L, "수주첨부.pdf", "SALES_ORDER", "SALES_ORDER", 7L, true, "SO-7")));
        when(searchDAO.selectFileCount(anyMap())).thenReturn(1L);
        when(searchDAO.selectDocumentHeaders(anyMap())).thenReturn(Collections.singletonList(
                row(SearchDocType.SALES_ORDER, 7L, "SO-7", "2026-12-10 10:00:00")));

        SearchItemVO item = service.search(user, "첨부", "FILE", 0, 5).getGroups().get(0).getItems().get(0);

        assertEquals("SALES_ORDER", item.getTarget().getDocType());
        assertEquals(Long.valueOf(7L), item.getTarget().getId());
    }

    @Test
    void fileOfOutboundCarriesItsRequestId() throws Exception {
        tree(menu(3L, "출고", SearchDocType.PURCHASE_OUTBOUND.getReadMenuPath(), true));
        when(searchDAO.selectFiles(anyMap())).thenReturn(Collections.singletonList(
                file(30L, "출고첨부.pdf", "PURCHASE_OUTBOUND", "PURCHASE_OUTBOUND", 7L, true, "OUT-7")));
        when(searchDAO.selectFileCount(anyMap())).thenReturn(1L);
        BusinessDocumentRowVO header = row(SearchDocType.PURCHASE_OUTBOUND, 7L, "OUT-7", "2026-12-10 10:00:00");
        header.setParentId(3L);
        when(searchDAO.selectDocumentHeaders(anyMap())).thenReturn(Collections.singletonList(header));

        SearchItemVO item = service.search(user, "첨부", "FILE", 0, 5).getGroups().get(0).getItems().get(0);

        assertEquals(Long.valueOf(3L), item.getTarget().getParentId());
    }

    private DocumentApprovalStatusListItemVO approval(Long id, String title, String updatedAt) {
        DocumentApprovalStatusListItemVO item = new DocumentApprovalStatusListItemVO();
        item.setElectronicApprovalId(id);
        item.setTitle(title);
        if (updatedAt != null) {
            item.setUpdatedAt(Timestamp.valueOf(updatedAt));
        }
        return item;
    }

    private FileRowVO file(Long id, String name, String ownerType, String parentType, Long parentId,
            boolean visible, String parentNo) {
        FileRowVO row = new FileRowVO();
        row.setFileId(id);
        row.setFileName(name);
        row.setOwnerType(ownerType);
        row.setOwnerId(id + 1000L);
        row.setParentType(parentType);
        row.setParentId(parentId);
        row.setParentVisible(visible);
        row.setParentNo(parentNo);
        row.setCreatedAt(Timestamp.valueOf("2026-12-10 10:00:00"));
        return row;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> fileParams() throws Exception {
        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(searchDAO).selectFiles(params.capture());
        return params.getValue();
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> fileCountParams() throws Exception {
        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(searchDAO).selectFileCount(params.capture());
        return params.getValue();
    }

    @SuppressWarnings("unchecked")
    private List<String> ownerTypes(Map<String, Object> params) {
        return ((List<SearchFileParent>) params.get("ownerRules")).stream()
                .map(SearchFileParent::getOwnerType).collect(Collectors.toList());
    }

    private BusinessDocumentRowVO row(SearchDocType type, Long id, String docNo, String sortAt) {
        BusinessDocumentRowVO row = new BusinessDocumentRowVO();
        row.setDocType(type.name());
        row.setDocId(id);
        row.setDocNo(docNo);
        row.setCreatedAt(Timestamp.valueOf(sortAt));
        return row;
    }

    private void tree(MenuTreeNodeVO... nodes) throws Exception {
        MyMenuResponseVO response = new MyMenuResponseVO();
        MenuTreeNodeVO root = menu(100L, "그룹웨어", "/groupware", false);
        root.setChildren(Collections.unmodifiableList(Arrays.asList(nodes)));
        response.setMenus(Collections.singletonList(root));
        when(menus.getMyMenuTree(eq(4L), eq(user.getId()), any(), any())).thenReturn(response);
    }

    private MenuTreeNodeVO menu(Long id, String name, String path, boolean read) {
        MenuTreeNodeVO node = new MenuTreeNodeVO();
        node.setMenuId(id);
        node.setName(name);
        node.setPath(path);
        MenuPermissionVO permission = new MenuPermissionVO();
        permission.setRead(read);
        node.setPermissions(permission);
        return node;
    }

    @Test
    void documentSearchPassesCommentMatchedIdsPerType() throws Exception {
        tree(menu(2L, "문서", "/groupware/doc/write", true),
                menu(3L, "수주현황", SearchDocType.SALES_ORDER.getReadMenuPath(), true));
        when(searchDAO.selectMatchedComments(anyMap())).thenReturn(Arrays.asList(
                comment("APPROVAL", 18L, "검색"), comment("SALES_ORDER", 7L, "검색"),
                comment("SALES_ORDER", 8L, "검색"), comment("NOTICE", 20L, "검색")));
        approvalPageReturns();

        service.search(user, "검색", "DOCUMENT", 0, 5);

        ArgumentCaptor<DocumentApprovalListQueryVO> query =
                ArgumentCaptor.forClass(DocumentApprovalListQueryVO.class);
        verify(documents).searchDocuments(eq(user), eq("ALL"), query.capture());
        assertEquals("18", query.getValue().getCommentMatchedIds());
        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(searchDAO).selectBusinessDocuments(params.capture());
        assertEquals(Collections.singletonMap("SALES_ORDER", "7,8"), params.getValue().get("commentIds"));
    }

    @Test
    void noticeSearchPassesCommentMatchedIds() throws Exception {
        tree(menu(3L, "공지", "/groupware/community/notice", true));
        when(searchDAO.selectMatchedComments(anyMap()))
                .thenReturn(Collections.singletonList(comment("NOTICE", 20L, "회의 일정_변경")));
        NoticeBoardPostVO post = new NoticeBoardPostVO();
        post.setPostId(20L);
        post.setTitle("안내");
        post.setWriterName("작성자");
        when(notices.selectNoticePostList(anyMap())).thenReturn(Collections.singletonList(post));
        when(notices.selectNoticePostCount(anyMap())).thenReturn(1L);

        SearchItemVO item = service.search(user, "일정_", "NOTICE", 0, 5).getGroups().get(0).getItems().get(0);

        assertEquals("작성자 · 댓글: 회의 일정_변경", item.getDescription());
        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(notices).selectNoticePostList(params.capture());
        assertEquals("20", params.getValue().get("commentMatchedIds"));
        verify(searchDAO).selectMatchedComments(params.capture());
        assertEquals("일정\\_", params.getValue().get("keyword"));
        assertEquals(4L, params.getValue().get("tenantId"));
    }

    @Test
    void matchedCommentIsAppendedToApprovalAndBusinessDescription() throws Exception {
        tree(menu(2L, "문서", "/groupware/doc/write", true),
                menu(3L, "수주현황", SearchDocType.SALES_ORDER.getReadMenuPath(), true));
        when(searchDAO.selectMatchedComments(anyMap())).thenReturn(Arrays.asList(
                comment("APPROVAL", 18L, "결재 검색 의견"), comment("SALES_ORDER", 7L, "수주 검색 의견")));
        approvalPageReturns(approval(18L, "제목", "2026-12-20 10:00:00"));
        when(searchDAO.selectBusinessDocuments(anyMap())).thenReturn(Collections.singletonList(
                row(SearchDocType.SALES_ORDER, 7L, "SO-7", "2026-12-10 10:00:00")));
        when(searchDAO.selectBusinessDocumentCount(anyMap())).thenReturn(1L);

        List<SearchItemVO> items = service.search(user, "검색", "DOCUMENT", 0, 5).getGroups().get(0).getItems();

        assertEquals("댓글: 결재 검색 의견", items.get(0).getDescription());
        assertTrue(items.get(1).getDescription().endsWith(" · 댓글: 수주 검색 의견"));
    }

    @Test
    void repeatedSpacesInKeywordStillMatchComments() throws Exception {
        tree(menu(3L, "공지", "/groupware/community/notice", true));
        noticeWithComment("회의 일정 변경");

        String description = service.search(user, "회의   일정", "NOTICE", 0, 5)
                .getGroups().get(0).getItems().get(0).getDescription();

        assertEquals("댓글: 회의 일정 변경", description);
        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(searchDAO).selectMatchedComments(params.capture());
        assertEquals("회의 일정", params.getValue().get("keyword"));
    }

    @Test
    void approvalAndNoticeKeywordsTreatWildcardsLiterally() throws Exception {
        tree(menu(2L, "문서", "/groupware/doc/write", true),
                menu(3L, "공지", "/groupware/community/notice", true));
        approvalPageReturns();
        when(notices.selectNoticePostList(anyMap())).thenReturn(Collections.emptyList());
        when(notices.selectNoticePostCount(anyMap())).thenReturn(0L);

        service.search(user, "10_%", "DOCUMENT", 0, 5);
        service.search(user, "10_%", "NOTICE", 0, 5);

        ArgumentCaptor<DocumentApprovalListQueryVO> query =
                ArgumentCaptor.forClass(DocumentApprovalListQueryVO.class);
        verify(documents).searchDocuments(eq(user), eq("ALL"), query.capture());
        assertEquals("10\\_\\%", query.getValue().getKeyword());
        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(notices).selectNoticePostList(params.capture());
        assertEquals("10\\_\\%", params.getValue().get("keyword"));
    }

    @Test
    void commentScanIsLimitedToReadableOwnerTypes() throws Exception {
        tree(menu(2L, "문서", "/groupware/doc/write", true),
                menu(3L, "수주현황", SearchDocType.SALES_ORDER.getReadMenuPath(), true),
                menu(4L, "공지", "/groupware/community/notice", false));
        approvalPageReturns();

        service.search(user, "검색", "DOCUMENT", 0, 5);

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(searchDAO).selectMatchedComments(params.capture());
        assertEquals(Arrays.asList("APPROVAL", "SALES_ORDER"), params.getValue().get("ownerTypes"));
    }

    @Test
    void commentScanIsSkippedWithoutReadableDestination() throws Exception {
        tree(menu(2L, "문서", "/groupware/doc/write", false),
                menu(3L, "공지", "/groupware/community/notice", false));

        service.search(user, "검색", "DOCUMENT", 0, 5);
        service.search(user, "검색", "NOTICE", 0, 5);

        verify(searchDAO, never()).selectMatchedComments(anyMap());
    }

    @Test
    void commentSnippetKeepsKeywordWithin50Chars() throws Exception {
        tree(menu(3L, "공지", "/groupware/community/notice", true));
        String head = String.join("", Collections.nCopies(40, "가"));
        String tail = String.join("", Collections.nCopies(60, "나"));
        noticeWithComment(head + "ABC" + tail);

        String description = service.search(user, "abc", "NOTICE", 0, 5)
                .getGroups().get(0).getItems().get(0).getDescription();

        assertEquals("댓글: …" + head.substring(0, 20) + "ABC" + tail.substring(0, 27) + "…", description);
    }

    @Test
    void blankCommentTextAddsNothing() throws Exception {
        tree(menu(3L, "공지", "/groupware/community/notice", true));
        noticeWithComment(" ");

        assertEquals("", service.search(user, "abc", "NOTICE", 0, 5)
                .getGroups().get(0).getItems().get(0).getDescription());
    }

    @Test
    void menuAndFileSearchDoNotQueryComments() throws Exception {
        tree(menu(2L, "문서", "/docs", true));
        when(searchDAO.selectFiles(anyMap())).thenReturn(Collections.emptyList());
        when(searchDAO.selectFileCount(anyMap())).thenReturn(0L);

        service.search(user, "문서", "MENU", 0, 5);
        service.search(user, "문서", "FILE", 0, 5);

        verify(searchDAO, never()).selectMatchedComments(anyMap());
    }

    private CommentMatchVO comment(String ownerType, Long ownerId, String text) {
        CommentMatchVO match = new CommentMatchVO();
        match.setOwnerType(ownerType);
        match.setOwnerId(ownerId);
        match.setText(text);
        return match;
    }

    private void noticeWithComment(String text) throws Exception {
        when(searchDAO.selectMatchedComments(anyMap()))
                .thenReturn(Collections.singletonList(comment("NOTICE", 20L, text)));
        NoticeBoardPostVO post = new NoticeBoardPostVO();
        post.setPostId(20L);
        post.setTitle("안내");
        when(notices.selectNoticePostList(anyMap())).thenReturn(Collections.singletonList(post));
        when(notices.selectNoticePostCount(anyMap())).thenReturn(1L);
    }

    private void approvalPageReturns(DocumentApprovalStatusListItemVO... items) throws Exception {
        DocumentApprovalListPageVO page = new DocumentApprovalListPageVO();
        page.setResultList(Arrays.asList(items));
        page.setTotalRowCount(items.length);
        when(documents.searchDocuments(any(), anyString(), any())).thenReturn(page);
    }
}
