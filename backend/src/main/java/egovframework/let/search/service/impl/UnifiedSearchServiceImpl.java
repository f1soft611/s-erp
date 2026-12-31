package egovframework.let.search.service.impl;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.Date;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.approval.domain.model.DocumentApprovalListQueryVO;
import egovframework.let.groupware.approval.domain.model.DocumentApprovalListPageVO;
import egovframework.let.groupware.approval.domain.model.DocumentApprovalStatusListItemVO;
import egovframework.let.groupware.approval.status.service.DocumentApprovalStatusService;
import egovframework.let.groupware.community.notice.domain.model.NoticeBoardPostVO;
import egovframework.let.groupware.community.notice.domain.repository.NoticeBoardDAO;
import egovframework.let.search.domain.model.BusinessDocumentRowVO;
import egovframework.let.search.domain.model.CommentMatchVO;
import egovframework.let.search.domain.model.FileRowVO;
import egovframework.let.search.domain.model.SearchDocType;
import egovframework.let.search.domain.model.SearchFileParent;
import egovframework.let.search.domain.model.SearchGroupVO;
import egovframework.let.search.domain.model.SearchItemVO;
import egovframework.let.search.domain.model.SearchResponseVO;
import egovframework.let.search.domain.model.SearchTargetVO;
import egovframework.let.search.domain.repository.UnifiedSearchDAO;
import egovframework.let.search.service.UnifiedSearchService;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.menus.service.SystemMenuService;

@Service("unifiedSearchService")
public class UnifiedSearchServiceImpl implements UnifiedSearchService {
    private static final String DOCUMENT_PATH = "/groupware/doc/write";
    private static final String NOTICE_PATH = "/groupware/community/notice";
    private static final List<String> TYPES =
            Collections.unmodifiableList(Arrays.asList("MENU", "DOCUMENT", "NOTICE", "FILE"));
    /** 결재 목록 서비스가 허용하는 한 번의 최대 조회 건수. */
    private static final int APPROVAL_CHUNK_SIZE = 200;
    private static final String ROOM_DOC_TYPE = "WORKSPACE_ROOM";
    private static final int SNIPPET_LEAD_LENGTH = 20;
    private static final int SNIPPET_MAX_LENGTH = 50;
    /** 같은 일시에서 결재를 업무 문서(SearchDocType 선언 순서)보다 앞에 둔다. */
    private static final int APPROVAL_RANK = -1;
    private static final Comparator<DocumentCandidate> CANDIDATE_ORDER = (a, b) -> {
        int compared = Long.compare(b.sortAt, a.sortAt);
        if (compared != 0) return compared;
        compared = Integer.compare(a.rank, b.rank);
        return compared != 0 ? compared : Long.compare(b.id, a.id);
    };
    private final SystemMenuService menuService;
    private final DocumentApprovalStatusService documentService;
    private final NoticeBoardDAO noticeDAO;
    private final UnifiedSearchDAO searchDAO;

    public UnifiedSearchServiceImpl(SystemMenuService menuService,
            DocumentApprovalStatusService documentService, NoticeBoardDAO noticeDAO, UnifiedSearchDAO searchDAO) {
        this.menuService = menuService;
        this.documentService = documentService;
        this.noticeDAO = noticeDAO;
        this.searchDAO = searchDAO;
    }

    @Override
    @Transactional(readOnly = true)
    public SearchResponseVO search(LoginVO user, String keyword, String type, int offset, int limit)
            throws Exception {
        SearchAccess.requireLogin(user);
        String text = keyword == null ? "" : keyword.trim();
        if (text.length() < 2 || text.length() > 100 || (!"ALL".equals(type) && !TYPES.contains(type))
                || offset < 0 || offset > 10000 || limit < 1 || limit > 20
                || ("ALL".equals(type) && offset != 0)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "검색 조건이 올바르지 않습니다.");
        }
        List<SearchItemVO> menus = SearchAccess.readableMenus(menuService, user);
        Set<String> readablePaths = menus.stream().map(SearchItemVO::getPath).collect(Collectors.toSet());
        List<SearchGroupVO> groups = new ArrayList<>();
        List<String> targets = "ALL".equals(type) ? TYPES : Collections.singletonList(type);
        // 댓글 평문은 연속 공백을 하나로 줄였으므로 댓글 검색어도 같게 맞춘다.
        String commentText = text.replaceAll("\\s+", " ");
        Map<String, Map<Long, String>> comments =
                matchedComments(user, commentText, commentOwnerTypes(targets, readablePaths));
        for (String current : targets) {
            switch (current) {
                case "MENU":
                    String lowerText = text.toLowerCase(Locale.ROOT);
                    List<SearchItemVO> matches = menus.stream()
                            .filter(item -> item.getTitle().toLowerCase(Locale.ROOT).contains(lowerText)
                                    || item.getPath().toLowerCase(Locale.ROOT).contains(lowerText))
                            .collect(Collectors.toList());
                    groups.add(new SearchGroupVO(current,
                            matches.stream().skip(offset).limit(limit).collect(Collectors.toList()),
                            matches.size(), offset, limit));
                    break;
                case "DOCUMENT":
                    groups.add(documents(user, text, commentText, readablePaths, comments, offset, limit));
                    break;
                case "NOTICE":
                    groups.add(readablePaths.contains(NOTICE_PATH)
                            ? notices(user, text, commentText, comments, offset, limit) : empty(current, offset, limit));
                    break;
                case "FILE":
                    groups.add(files(user, text, readablePaths, offset, limit));
                    break;
                default:
                    throw new IllegalStateException("Unsupported search type");
            }
        }
        return new SearchResponseVO(groups);
    }

    /**
     * 전자결재와 업무 문서를 하나의 목록으로 병합한다. 두 소스를 같은 윈도(0 ~ offset+limit)로 조회한 뒤
     * 정렬 키(일시 DESC, 종류 순서 ASC - 결재 먼저, ID DESC)로 병합하고 요청 페이지만 잘라 낸다.
     */
    private SearchGroupVO documents(LoginVO user, String keyword, String commentText, Set<String> readablePaths,
            Map<String, Map<Long, String>> comments, int offset, int limit) throws Exception {
        int window = offset + limit;
        List<DocumentCandidate> approvals = new ArrayList<>();
        long approvalTotal = 0L;
        if (readablePaths.contains(DOCUMENT_PATH)) {
            // 결재 목록 서비스는 한 번에 200건까지만 허용하므로 윈도를 나누어 조회한다.
            int fetched = 0;
            while (fetched < window) {
                int size = Math.min(APPROVAL_CHUNK_SIZE, window - fetched);
                DocumentApprovalListPageVO page = approvalPage(user, keyword, joinIds(comments.get("APPROVAL")), fetched, size);
                if (fetched == 0) {
                    approvalTotal = page.getTotalRowCount();
                }
                for (DocumentApprovalStatusListItemVO item : page.getResultList()) {
                    approvals.add(approvalCandidate(item, commentText, comments.get("APPROVAL")));
                }
                fetched += size;
                if (page.getResultList().size() < size || fetched >= approvalTotal) {
                    break;
                }
            }
        }
        List<SearchDocType> types = SearchDocType.businessTypes().stream()
                .filter(docType -> readablePaths.contains(docType.getReadMenuPath()))
                .collect(Collectors.toList());
        List<DocumentCandidate> businesses = new ArrayList<>();
        long businessTotal = 0L;
        if (!types.isEmpty()) {
            Map<String, Object> params = new HashMap<>();
            params.put("tenantId", user.getTenantId());
            params.put("loginCode", user.getId());
            // 작업표준서 작성자(created_by bigint)는 사용자 ID 로 비교한다. search() 가 숫자 형식을 검증했다.
            params.put("userId", user.getUniqId());
            params.put("keyword", UnifiedSearchDAO.escapeLike(keyword));
            params.put("types", types);
            params.put("includeRooms", types.contains(SearchDocType.WORKSPACE_POST));
            Map<String, String> commentIds = new HashMap<>();
            for (SearchDocType docType : types) {
                String ids = joinIds(comments.get(docType.getCommentOwnerType()));
                if (ids != null) {
                    commentIds.put(docType.name(), ids);
                }
            }
            params.put("commentIds", commentIds);
            params.put("firstIndex", 0);
            params.put("recordCountPerPage", window);
            List<BusinessDocumentRowVO> rows = searchDAO.selectBusinessDocuments(params);
            Long count = searchDAO.selectBusinessDocumentCount(params);
            if (rows == null || count == null) {
                throw new IllegalStateException("업무 문서 검색 결과를 확인할 수 없습니다.");
            }
            for (BusinessDocumentRowVO row : rows) {
                businesses.add(businessCandidate(row, commentText, comments));
            }
            businessTotal = count;
        }
        List<SearchItemVO> items = merge(approvals, businesses).stream()
                .skip(offset).limit(limit).map(candidate -> candidate.item).collect(Collectors.toList());
        return new SearchGroupVO("DOCUMENT", items, approvalTotal + businessTotal, offset, limit);
    }

    private DocumentApprovalListPageVO approvalPage(LoginVO user, String keyword, String commentMatchedIds,
            int offset, int limit) throws Exception {
        DocumentApprovalListQueryVO query = new DocumentApprovalListQueryVO();
        // 결재 SQL 의 ILIKE 는 기본 이스케이프 문자가 \ 이므로 %, _ 를 글자 그대로 비교한다.
        query.setKeyword(UnifiedSearchDAO.escapeLike(keyword));
        query.applyCommentMatchedIds(commentMatchedIds);
        query.setOffset(offset);
        query.setLimit(limit);
        query.setSortField("updatedAt");
        query.setSortDirection("DESC");
        DocumentApprovalListPageVO page = documentService.searchDocuments(user, "ALL", query);
        if (page == null || page.getResultList() == null) {
            throw new IllegalStateException("문서 검색 결과를 확인할 수 없습니다.");
        }
        return page;
    }

    private DocumentCandidate approvalCandidate(DocumentApprovalStatusListItemVO item, String keyword,
            Map<Long, String> comments) {
        SearchItemVO searchItem = new SearchItemVO(item.getElectronicApprovalId(), "DOCUMENT", item.getTitle(),
                description(item.getDocumentNo(), item.getDrafterName(),
                        commentSnippet(comments, item.getElectronicApprovalId(), keyword)),
                DOCUMENT_PATH + "?approvalId=" + item.getElectronicApprovalId(),
                ChangeDoc.APPROVAL_DOCUMENT.getLabel());
        // 결재 목록은 updated_at DESC, electronic_approval_id DESC 로 정렬되어 온다.
        return new DocumentCandidate(searchItem, item.getUpdatedAt(), APPROVAL_RANK, item.getElectronicApprovalId());
    }

    private DocumentCandidate businessCandidate(BusinessDocumentRowVO row, String keyword,
            Map<String, Map<Long, String>> comments) {
        if (ROOM_DOC_TYPE.equals(row.getDocType())) {
            return roomCandidate(row);
        }
        SearchDocType docType;
        try {
            docType = SearchDocType.valueOf(row.getDocType());
        } catch (IllegalArgumentException | NullPointerException e) {
            throw new IllegalStateException("알 수 없는 업무 문서 종류입니다.", e);
        }
        SearchItemVO searchItem = BusinessSearchItems.item(row, docType,
                commentSnippet(comments.get(docType.getCommentOwnerType()), row.getDocId(), keyword));
        return new DocumentCandidate(searchItem, row.getCreatedAt(), docType.ordinal(), row.getDocId());
    }

    /** 이름이 일치한 협업방. 방을 여는 결과 1건이다. */
    private DocumentCandidate roomCandidate(BusinessDocumentRowVO row) {
        String date = row.getCreatedAt() == null ? null : new SimpleDateFormat("yyyy-MM-dd").format(row.getCreatedAt());
        SearchItemVO searchItem = new SearchItemVO(row.getDocId(), "DOCUMENT", row.getTitle(), description(date),
                SearchDocType.WORKSPACE_POST.getReadMenuPath(), "Works 협업방",
                new SearchTargetVO(ROOM_DOC_TYPE, row.getDocId(), null, null));
        // 같은 일시에서는 SQL 정렬(type_order 1000)처럼 문서 뒤에 둔다.
        return new DocumentCandidate(searchItem, row.getCreatedAt(), Integer.MAX_VALUE, row.getDocId());
    }

    /** 두 소스 각각의 정렬 순서를 보존하며 병합한다. */
    private List<DocumentCandidate> merge(List<DocumentCandidate> left, List<DocumentCandidate> right) {
        List<DocumentCandidate> merged = new ArrayList<>(left.size() + right.size());
        int i = 0;
        int j = 0;
        while (i < left.size() && j < right.size()) {
            if (CANDIDATE_ORDER.compare(left.get(i), right.get(j)) <= 0) {
                merged.add(left.get(i++));
            } else {
                merged.add(right.get(j++));
            }
        }
        merged.addAll(left.subList(i, left.size()));
        merged.addAll(right.subList(j, right.size()));
        return merged;
    }

    private static final class DocumentCandidate {
        private final SearchItemVO item;
        private final long sortAt;
        private final int rank;
        private final long id;

        private DocumentCandidate(SearchItemVO item, Date sortAt, int rank, Long id) {
            this.item = item;
            this.sortAt = sortAt == null ? Long.MIN_VALUE : sortAt.getTime();
            this.rank = rank;
            this.id = id == null ? Long.MIN_VALUE : id;
        }
    }

    /** 이번 검색에서 결과에 쓸 수 있는(조회 권한이 있는) 댓글 owner_type. */
    private List<String> commentOwnerTypes(List<String> targets, Set<String> readablePaths) {
        List<String> ownerTypes = new ArrayList<>();
        if (targets.contains("DOCUMENT")) {
            if (readablePaths.contains(DOCUMENT_PATH)) {
                ownerTypes.add("APPROVAL");
            }
            for (SearchDocType docType : SearchDocType.businessTypes()) {
                if (readablePaths.contains(docType.getReadMenuPath())) {
                    ownerTypes.add(docType.getCommentOwnerType());
                }
            }
        }
        if (targets.contains("NOTICE") && readablePaths.contains(NOTICE_PATH)) {
            ownerTypes.add("NOTICE");
        }
        return ownerTypes;
    }

    /** owner_type → (문서 ID → 댓글 평문). */
    private Map<String, Map<Long, String>> matchedComments(LoginVO user, String keyword, List<String> ownerTypes)
            throws Exception {
        if (ownerTypes.isEmpty()) {
            return Collections.emptyMap();
        }
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put("ownerTypes", ownerTypes);
        params.put("keyword", UnifiedSearchDAO.escapeLike(keyword));
        List<CommentMatchVO> rows = searchDAO.selectMatchedComments(params);
        if (rows == null) {
            throw new IllegalStateException("댓글 검색 결과를 확인할 수 없습니다.");
        }
        Map<String, Map<Long, String>> result = new HashMap<>();
        for (CommentMatchVO row : rows) {
            result.computeIfAbsent(row.getOwnerType(), key -> new LinkedHashMap<>())
                    .put(row.getOwnerId(), row.getText());
        }
        return result;
    }

    private String joinIds(Map<Long, String> comments) {
        return comments == null || comments.isEmpty() ? null
                : comments.keySet().stream().map(String::valueOf).collect(Collectors.joining(","));
    }

    /** "댓글: …" 발췌. 검색어 앞 20자부터 최대 50자(코드포인트), 잘린 쪽에 말줄임표. */
    private String commentSnippet(Map<Long, String> comments, Long ownerId, String keyword) {
        String text = comments == null ? null : comments.get(ownerId);
        if (!StringUtils.hasText(text)) {
            return null;
        }
        int found = 0;
        for (int i = 0; i + keyword.length() <= text.length(); i++) {
            if (text.regionMatches(true, i, keyword, 0, keyword.length())) {
                found = i;
                break;
            }
        }
        int total = text.codePointCount(0, text.length());
        int start = Math.max(0, text.codePointCount(0, found) - SNIPPET_LEAD_LENGTH);
        int end = Math.min(total, start + SNIPPET_MAX_LENGTH);
        return "댓글: " + (start > 0 ? "…" : "")
                + text.substring(text.offsetByCodePoints(0, start), text.offsetByCodePoints(0, end))
                + (end < total ? "…" : "");
    }

    private SearchGroupVO notices(LoginVO user, String keyword, String commentText,
            Map<String, Map<Long, String>> comments, int offset, int limit) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put("boardTypeCode", "NOTICE");
        params.put("keyword", UnifiedSearchDAO.escapeLike(keyword));
        params.put("commentMatchedIds", joinIds(comments.get("NOTICE")));
        params.put("firstIndex", offset);
        params.put("recordCountPerPage", limit);
        List<NoticeBoardPostVO> posts = noticeDAO.selectNoticePostList(params);
        Long count = noticeDAO.selectNoticePostCount(params);
        if (posts == null || count == null) {
            throw new IllegalStateException("공지 검색 결과를 확인할 수 없습니다.");
        }
        List<SearchItemVO> items = posts.stream()
                .map(post -> new SearchItemVO(post.getPostId(), "NOTICE", post.getTitle(),
                        description(post.getWriterName(),
                                commentSnippet(comments.get("NOTICE"), post.getPostId(), commentText)),
                        NOTICE_PATH + "?dashboardPostId=" + post.getPostId()))
                .collect(Collectors.toList());
        return new SearchGroupVO("NOTICE", items, count, offset, limit);
    }

    /**
     * 파일 검색. (a) 내가 올린 파일 또는 (b) 열람 가능한 부모 문서의 파일. (b) 규칙은 부모 종류의 메뉴 READ 가 있는
     * 매핑만 전달하며, 실제 부모 문서 열람 판정(작성자·결재 관련자·삭제 여부)은 SQL 이 한다.
     * 부모로 이동할 수 없는 파일(매핑 없음, 부모 열람 불가)은 path 를 빈 문자열로 둔다.
     */
    private SearchGroupVO files(LoginVO user, String keyword, Set<String> readablePaths, int offset, int limit)
            throws Exception {
        List<SearchFileParent> rules = SearchFileParent.all().stream()
                .filter(parent -> readablePaths.contains(parent.getReadMenuPath()))
                .collect(Collectors.toList());
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put("loginCode", user.getId());
        params.put("userId", user.getUniqId());
        // 전자결재 관련자 규칙(DocumentApprovalDAO.documentReadAccess)의 파라미터. 결재 서비스 actorParams 와 같다.
        params.put("drafterId", user.getId());
        params.put("participantUserId", user.getUniqId());
        params.put("keyword", UnifiedSearchDAO.escapeLike(keyword));
        params.put("ownerRules", rules);
        params.put("firstIndex", offset);
        params.put("recordCountPerPage", limit);
        List<FileRowVO> rows = searchDAO.selectFiles(params);
        Long count = searchDAO.selectFileCount(params);
        if (rows == null || count == null) {
            throw new IllegalStateException("파일 검색 결과를 확인할 수 없습니다.");
        }
        Map<String, BusinessDocumentRowVO> headers = openHeaders(user, rows);
        List<SearchItemVO> items = new ArrayList<>(rows.size());
        for (FileRowVO row : rows) {
            items.add(fileItem(row, headers));
        }
        return new SearchGroupVO("FILE", items, count, offset, limit);
    }

    /** 첨부의 부모 문서를 여는 데 헤더 값(출고의뢰 ID·생산일)이 필요한 것만 조회한다. */
    private Map<String, BusinessDocumentRowVO> openHeaders(LoginVO user, List<FileRowVO> rows) throws Exception {
        Map<SearchDocType, Set<String>> ids = new LinkedHashMap<>();
        for (FileRowVO row : rows) {
            SearchFileParent parent = SearchFileParent.fromOwnerType(row.getParentType());
            SearchDocType type = parent == null ? null : parent.getDocType();
            if (type != null && row.isParentVisible() && row.getParentId() != null
                    && (type.getParentIdSql() != null || type.getOpenDateSql() != null)) {
                ids.computeIfAbsent(type, key -> new LinkedHashSet<>()).add(String.valueOf(row.getParentId()));
            }
        }
        Map<String, BusinessDocumentRowVO> headers = new HashMap<>();
        for (Map.Entry<SearchDocType, Set<String>> entry : ids.entrySet()) {
            Map<String, Object> params = new HashMap<>();
            params.put("tenantId", user.getTenantId());
            params.put("type", entry.getKey());
            params.put("ids", String.join(",", entry.getValue()));
            for (BusinessDocumentRowVO header : searchDAO.selectDocumentHeaders(params)) {
                headers.put(entry.getKey().name() + header.getDocId(), header);
            }
        }
        return headers;
    }

    private SearchItemVO fileItem(FileRowVO row, Map<String, BusinessDocumentRowVO> headers) {
        SearchFileParent parent = SearchFileParent.fromOwnerType(row.getParentType());
        boolean navigable = parent != null && row.isParentVisible() && row.getParentId() != null;
        String date = row.getCreatedAt() == null ? null : new SimpleDateFormat("yyyy-MM-dd").format(row.getCreatedAt());
        String description = description(date, navigable ? row.getParentNo() : null);
        SearchTargetVO target = null;
        if (navigable && parent.getDocType() != null) {
            BusinessDocumentRowVO header = headers.get(parent.getDocType().name() + row.getParentId());
            target = new SearchTargetVO(parent.getDocType().name(), row.getParentId(),
                    header == null ? null : header.getParentId(), header == null ? null : header.getOpenDate());
        }
        return new SearchItemVO(row.getFileId(), "FILE", row.getFileName(), description,
                navigable ? parent.path(row.getParentId()) : "", parent == null ? null : parent.getLabel(), target);
    }

    private String description(String... parts) {
        return BusinessSearchItems.description(parts);
    }

    private SearchGroupVO empty(String type, int offset, int limit) {
        return new SearchGroupVO(type, Collections.emptyList(), 0, offset, limit);
    }
}
