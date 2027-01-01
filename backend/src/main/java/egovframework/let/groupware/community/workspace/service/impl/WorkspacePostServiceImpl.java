package egovframework.let.groupware.community.workspace.service.impl;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import javax.servlet.http.HttpServletResponse;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.domain.model.CommonFileVO;
import egovframework.com.common.service.CommonFileService;
import egovframework.com.common.service.RichTextDocumentSanitizer;
import egovframework.let.groupware.shared.service.GroupwareDocumentNoGenerator;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.groupware.shared.service.GroupwareDocumentNoGenerator.DocType;
import egovframework.let.groupware.community.works.domain.model.WorksImportRowVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceAttachmentVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceColumnCountVO;
import egovframework.let.groupware.community.works.service.impl.WorksJson;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceColumnVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceFieldGroupVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceFieldVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceRoomVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceSheetSaveRequestVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceCommentLocationVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceCommentSaveRequestVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceCommentVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostPageVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostSaveRequestVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;
import egovframework.let.groupware.community.workspace.service.WorkspacePostService;
import egovframework.let.groupware.notification.service.NotificationService;

@Service("workspacePostService")
public class WorkspacePostServiceImpl implements WorkspacePostService {

    static final String POST_FILE_OWNER = "WORKSPACE";
    static final String COMMENT_FILE_OWNER = "WORKSPACE_COMMENT";
    private static final String API_BASE = "/api/v1/groupware/workspace";
    private static final String SAVE_DENIED = "저장 권한이 없습니다.";
    private static final String COMMENT_NOT_FOUND = "댓글을 찾을 수 없습니다.";
    private static final int DEFAULT_PAGE_SIZE = 20;
    private static final int MAX_PAGE_SIZE = 50;
    private static final int SHEET_PAGE_SIZE = 100;
    private static final int SHEET_MAX_BATCH = 500;
    private static final String BAD_CURSOR = "조회 위치가 올바르지 않습니다.";
    private static final java.util.regex.Pattern CURSOR_PATTERN =
            java.util.regex.Pattern.compile("^(\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}:\\d{2}\\.\\d{6})\\|(\\d{1,18})$");

    private final WorkspaceDAO workspaceDAO;
    private final WorkspaceAccessService accessService;
    private final CommonFileService commonFileService;
    private final RichTextDocumentSanitizer sanitizer;
    private final NotificationService notificationService;

    private final GroupwareDocumentNoGenerator documentNoGenerator;
    private final SystemChangeHistoryService changeHistory;
    private final WorkspaceFieldSupport fieldSupport;

    public WorkspacePostServiceImpl(WorkspaceDAO workspaceDAO, WorkspaceAccessService accessService,
            CommonFileService commonFileService, RichTextDocumentSanitizer sanitizer,
            NotificationService notificationService, GroupwareDocumentNoGenerator documentNoGenerator) {
        this(workspaceDAO, accessService, commonFileService, sanitizer, notificationService, documentNoGenerator, null);
    }

    public WorkspacePostServiceImpl(WorkspaceDAO workspaceDAO, WorkspaceAccessService accessService,
            CommonFileService commonFileService, RichTextDocumentSanitizer sanitizer,
            NotificationService notificationService, GroupwareDocumentNoGenerator documentNoGenerator,
            SystemChangeHistoryService changeHistory) {
        this(workspaceDAO, accessService, commonFileService, sanitizer, notificationService, documentNoGenerator,
                changeHistory, new WorkspaceFieldSupport(workspaceDAO, null));
    }

    @org.springframework.beans.factory.annotation.Autowired
    public WorkspacePostServiceImpl(WorkspaceDAO workspaceDAO, WorkspaceAccessService accessService,
            CommonFileService commonFileService, RichTextDocumentSanitizer sanitizer,
            NotificationService notificationService, GroupwareDocumentNoGenerator documentNoGenerator,
            SystemChangeHistoryService changeHistory, WorkspaceFieldSupport fieldSupport) {
        this.fieldSupport = fieldSupport;
        this.changeHistory = changeHistory;
        this.documentNoGenerator = documentNoGenerator;
        this.workspaceDAO = workspaceDAO;
        this.accessService = accessService;
        this.commonFileService = commonFileService;
        this.sanitizer = sanitizer;
        this.notificationService = notificationService;
    }

    @Override
    public WorkspacePostVO getPost(LoginVO user, Long postId) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        WorkspacePostVO post = requirePost(user, me, postId, WorkspaceAccessService.LEVEL_READ, "").post;
        return withCommentsAndFiles(user, new ArrayList<>(Collections.singletonList(post))).get(0);
    }

    @Override
    public WorkspaceCommentLocationVO locateComment(LoginVO user, Long commentId) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        WorkspaceCommentLocationVO location = commentId == null
                ? null
                : workspaceDAO.selectCommentLocation(params(user, "commentId", commentId));
        if (location == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, COMMENT_NOT_FOUND);
        }
        try {
            accessService.requireRoomLevel(user, me, location.getRoomId(), WorkspaceAccessService.LEVEL_READ, "");
        } catch (ResponseStatusException e) {
            // 방을 읽을 수 없는 사용자에게 댓글의 존재 여부를 알리지 않는다.
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, COMMENT_NOT_FOUND);
        }
        return location;
    }

    @Override
    public WorkspacePostPageVO listPosts(LoginVO user, Long roomId, Integer size, String cursor, Long columnId)
            throws Exception {
        return listPosts(user, roomId, size, cursor, columnId, null, null);
    }

    @Override
    public List<WorkspaceFieldGroupVO> listFieldGroups(LoginVO user, Long roomId, Long fieldId) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        accessService.requireRoomLevel(user, me, roomId, WorkspaceAccessService.LEVEL_READ, "");
        return fieldSupport.groups(user.getTenantId(), roomId, requireField(user, roomId, fieldId));
    }

    private WorkspaceFieldVO requireField(LoginVO user, Long roomId, Long fieldId) throws Exception {
        for (WorkspaceFieldVO field : fieldSupport.load(user.getTenantId(), roomId)) {
            if (field.getFieldId().equals(fieldId)) {
                return field;
            }
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "항목을 확인해 주세요.");
    }

    @Override
    public WorkspacePostPageVO listPosts(LoginVO user, Long roomId, Integer size, String cursor, Long columnId,
            Long groupFieldId, String groupValue) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        accessService.requireRoomLevel(user, me, roomId, WorkspaceAccessService.LEVEL_READ, "");

        int pageSize = size == null ? DEFAULT_PAGE_SIZE : size.intValue();
        if (pageSize < 1 || pageSize > MAX_PAGE_SIZE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "조회 건수가 올바르지 않습니다.");
        }
        if (columnId != null && !findColumn(columnsOf(user, roomId), columnId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "이동할 수 없는 컬럼입니다.");
        }
        String[] cursorParts = decodeCursor(cursor);

        Map<String, Object> postParams = params(user, "roomId", roomId);
        postParams.put("columnId", columnId);
        if (groupFieldId != null) {
            postParams.put("groupKey", "f" + requireField(user, roomId, groupFieldId).getFieldId());
            postParams.put("groupValue", groupValue == null ? "" : groupValue);
        }
        Map<String, Object> countParams = new HashMap<>(postParams);
        if (cursorParts != null) {
            postParams.put("cursorCreatedAt", cursorParts[0]);
            postParams.put("cursorPostId", Long.valueOf(cursorParts[1]));
        }
        postParams.put("limit", Integer.valueOf(pageSize + 1));

        WorkspacePostPageVO page = new WorkspacePostPageVO();
        page.setTotalCount(workspaceDAO.selectPostCount(countParams));
        if (columnId == null && cursor == null) {
            List<WorkspaceColumnCountVO> counts = workspaceDAO.selectColumnPostCounts(countParams);
            page.setColumnCounts(counts == null ? new ArrayList<WorkspaceColumnCountVO>() : counts);
        }

        List<WorkspacePostVO> posts = workspaceDAO.selectPosts(postParams);
        if (posts == null || posts.isEmpty()) {
            return page;
        }
        if (posts.size() > pageSize) {
            posts = new ArrayList<>(posts.subList(0, pageSize));
            WorkspacePostVO last = posts.get(posts.size() - 1);
            page.setNextCursor(encodeCursor(last));
        }
        page.setItems(withCommentsAndFiles(user, posts));
        return page;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public WorkspacePostVO createPost(LoginVO user, Long roomId, WorkspacePostSaveRequestVO request) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        WorkspaceNotices notices = notices(user, me);
        WorkspacePostVO created = create(user, me, roomId, request, notices);
        notices.send();
        return created;
    }

    private WorkspacePostVO create(LoginVO user, WorkspaceUserVO me, Long roomId, WorkspacePostSaveRequestVO request,
            WorkspaceNotices notices) throws Exception {
        accessService.requireRoomLevel(user, me, roomId, WorkspaceAccessService.LEVEL_WRITE, SAVE_DENIED);
        String title = requireTitle(request);

        List<WorkspaceColumnVO> columns = columnsOf(user, roomId);
        Long columnId = null;
        if (!columns.isEmpty()) {
            columnId = findColumn(columns, request.getColumnId()) ? request.getColumnId() : columns.get(0).getColumnId();
        }
        Map<String, Object> params = actor(user, me);
        params.put("roomId", roomId);
        params.put("columnId", columnId);
        params.put("title", title);
        params.put("body", sanitizeBody(request.getBody()));
        List<WorkspaceFieldVO> fields = fieldSupport.load(user.getTenantId(), roomId);
        params.put("valuesJson", WorksJson.write(fieldSupport.merge(user.getTenantId(), fields,
                progressFieldId(user, roomId, fields), null, request.getValues())));
        params.put("docNo", documentNoGenerator.issue(DocType.WORKSPACE, user.getTenantId()));
        Long postId = workspaceDAO.insertPost(params);
        WorkspacePostVO created = loadPost(user, postId);
        fillColumnName(columns, created);
        fillFieldValues(user, fields, created);
        if (changeHistory != null) {
            changeHistory.recordCreate(ChangeDoc.WORKSPACE_POST, user.getTenantId(), user.getId(), postId,
                    created.getDocNo(), created);
        }
        notices.add(created, WorkspaceNotices.Action.CREATED);
        return created;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public WorkspacePostVO updatePost(LoginVO user, Long postId, WorkspacePostSaveRequestVO request) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceNotices notices = notices(user, accessService.requireUser(user));
        WorkspacePostVO updated = update(user, postId, request, false, notices);
        notices.send();
        return updated;
    }

    /** keepBody: 표에서 저장할 때는 저장된 본문을 그대로 둔다. */
    private WorkspacePostVO update(LoginVO user, Long postId, WorkspacePostSaveRequestVO request, boolean keepBody,
            WorkspaceNotices notices) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        WorkspacePostVO post = requirePost(user, me, postId, WorkspaceAccessService.LEVEL_WRITE, "수정 권한이 없습니다.").post;
        List<WorkspaceFieldVO> fields = fieldSupport.load(user.getTenantId(), post.getRoomId());
        // 항목이 있는 방은 작성자가 아니어도 상태·항목 값을 고친다. 제목·본문은 작성자만.
        boolean author = user.getId().equals(post.getWriterId());
        if (!author && fields.isEmpty()) {
            requireOwner(user, post.getWriterId(), "수정 권한이 없습니다.");
        }
        String title = author ? requireTitle(request) : null;

        List<WorkspaceColumnVO> columns = columnsOf(user, post.getRoomId());
        Long columnId = post.getColumnId();
        if (!columns.isEmpty() && request.getColumnId() != null && findColumn(columns, request.getColumnId())) {
            columnId = request.getColumnId();
        }
        Map<String, Object> params = actor(user, me);
        params.put("postId", postId);
        params.put("columnId", columnId);
        params.put("expectedUpdatedAt", StringUtils.hasText(request.getUpdatedAt()) ? request.getUpdatedAt() : null);
        params.put("valuesJson", request.getValues() == null ? null
                : WorksJson.write(fieldSupport.merge(user.getTenantId(), fields,
                        progressFieldId(user, post.getRoomId(), fields), valuesOf(post), request.getValues())));
        int changed;
        if (author) {
            params.put("title", title);
            params.put("body", keepBody ? post.getBody() : sanitizeBody(request.getBody()));
            changed = workspaceDAO.updatePost(params);
        } else {
            changed = workspaceDAO.updatePostValues(params);
        }
        if (changed == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "다른 사용자가 먼저 수정했습니다. 다시 열어 주세요.");
        }
        WorkspacePostVO updated = loadPost(user, postId);
        fillFieldValues(user, fields, post);
        fillFieldValues(user, fields, updated);
        fillColumnName(columns, post);
        fillColumnName(columns, updated);
        recordUpdate(user, postId, post, updated);
        notifyChange(notices, post, updated);
        return updated;
    }

    @Override
    public WorkspacePostPageVO listSheet(LoginVO user, Long roomId, int page, String keyword, String createdFrom,
            String createdTo, String filters, String statusIds) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        accessService.requireRoomLevel(user, me, roomId, WorkspaceAccessService.LEVEL_READ, "");
        Map<String, Object> params = WorkspaceSheetCondition.params(fieldSupport, user.getTenantId(), roomId,
                keyword, createdFrom, createdTo, filters, statusIds);
        params.put("size", SHEET_PAGE_SIZE);
        params.put("offset", (Math.max(page, 1) - 1) * SHEET_PAGE_SIZE);
        List<WorkspacePostVO> rows = workspaceDAO.selectSheetRows(params);
        if (rows == null) {
            rows = new ArrayList<>();
        }
        fillValues(user, rows);
        WorkspacePostPageVO result = new WorkspacePostPageVO();
        result.setItems(rows);
        result.setTotalCount(workspaceDAO.selectSheetCount(params));
        return result;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void saveSheet(LoginVO user, Long roomId, WorkspaceSheetSaveRequestVO request) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        accessService.requireRoomLevel(user, me, roomId, WorkspaceAccessService.LEVEL_WRITE, SAVE_DENIED);
        if (request == null || request.getCreated().size() + request.getUpdated().size()
                + request.getDeleted().size() > SHEET_MAX_BATCH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "한 번에 500행까지 저장할 수 있습니다.");
        }
        WorkspaceNotices notices = notices(user, me);
        for (WorkspacePostSaveRequestVO row : request.getCreated()) {
            try {
                create(user, me, roomId, row, notices);
            } catch (ResponseStatusException e) {
                throw named(row.getTitle(), e);
            }
        }
        for (WorkspacePostSaveRequestVO row : request.getUpdated()) {
            WorkspacePostVO post = requireRow(user, roomId, row.getPostId());
            try {
                if (!user.getId().equals(post.getWriterId()) && row.getTitle() != null
                        && !row.getTitle().trim().equals(post.getTitle())) {
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN, "제목은 작성자만 바꿀 수 있습니다.");
                }
                WorkspacePostSaveRequestVO change = new WorkspacePostSaveRequestVO();
                change.setTitle(row.getTitle() == null ? post.getTitle() : row.getTitle());
                change.setColumnId(row.getColumnId() == null ? post.getColumnId() : row.getColumnId());
                change.setValues(row.getValues());
                change.setUpdatedAt(row.getUpdatedAt());
                update(user, row.getPostId(), change, true, notices);
            } catch (ResponseStatusException e) {
                throw named(post.getTitle(), e);
            }
        }
        for (WorkspacePostSaveRequestVO row : request.getDeleted()) {
            WorkspacePostVO post = requireRow(user, roomId, row.getPostId());
            try {
                if (row.getUpdatedAt() == null || !row.getUpdatedAt().equals(post.getUpdatedAt())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "다른 사용자가 먼저 수정했습니다. 다시 조회해 주세요.");
                }
                delete(user, me, row.getPostId(), notices);
            } catch (ResponseStatusException e) {
                throw named(post.getTitle(), e);
            }
        }
        notices.send();
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public int importSheet(LoginVO user, Long roomId, List<WorksImportRowVO> rows) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        accessService.requireRoomLevel(user, me, roomId, WorkspaceAccessService.LEVEL_WRITE, SAVE_DENIED);
        if (rows == null || rows.isEmpty() || rows.size() > SHEET_MAX_BATCH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "한 번에 1~500행을 올릴 수 있습니다.");
        }
        List<WorkspacePostSaveRequestVO> requests =
                fieldSupport.importPosts(user.getTenantId(), roomId, columnsOf(user, roomId), rows);
        // 화면에서 쓴 글과 같은 경로로 넣어 문서번호와 이력이 똑같이 남는다.
        WorkspaceNotices notices = notices(user, me);
        for (WorkspacePostSaveRequestVO request : requests) {
            create(user, me, roomId, request, notices);
        }
        notices.send();
        return requests.size();
    }

    /** 요청의 글 번호가 이 방의 글인지 확인한다. */
    private WorkspacePostVO requireRow(LoginVO user, Long roomId, Long postId) throws Exception {
        WorkspacePostVO post = postId == null ? null : workspaceDAO.selectPostById(params(user, "postId", postId));
        if (post == null || !roomId.equals(post.getRoomId())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "글을 찾을 수 없습니다.");
        }
        return post;
    }

    private static ResponseStatusException named(String title, ResponseStatusException e) {
        // 표에는 '다시 열기'가 없으므로 동시 수정 안내는 다시 조회로 알린다.
        String reason = e.getStatus() == HttpStatus.CONFLICT ? "다른 사용자가 먼저 수정했습니다. 다시 조회해 주세요." : e.getReason();
        return new ResponseStatusException(e.getStatus(), "'" + (title == null ? "" : title) + "': " + reason);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public WorkspacePostVO updateValues(LoginVO user, Long postId, WorkspacePostSaveRequestVO request) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        WorkspacePostVO post = requirePost(user, me, postId, WorkspaceAccessService.LEVEL_WRITE, SAVE_DENIED).post;
        List<WorkspaceFieldVO> fields = fieldSupport.load(user.getTenantId(), post.getRoomId());
        if (fields.isEmpty() || request == null || request.getValues() == null || request.getValues().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "바꿀 항목 값이 없습니다.");
        }
        Map<String, Object> sent = new LinkedHashMap<>(request.getValues());
        fieldSupport.fillDepartments(user.getTenantId(), fields, sent);

        Map<String, Object> params = actor(user, me);
        params.put("postId", postId);
        params.put("columnId", post.getColumnId());
        params.put("expectedUpdatedAt", StringUtils.hasText(request.getUpdatedAt()) ? request.getUpdatedAt() : null);
        params.put("valuesJson", WorksJson.write(fieldSupport.merge(user.getTenantId(), fields,
                progressFieldId(user, post.getRoomId(), fields), valuesOf(post), sent)));
        if (workspaceDAO.updatePostValues(params) == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "다른 사용자가 먼저 수정했습니다. 다시 열어 주세요.");
        }
        WorkspacePostVO updated = loadPost(user, postId);
        List<WorkspaceColumnVO> columns = columnsOf(user, post.getRoomId());
        fillColumnName(columns, post);
        fillColumnName(columns, updated);
        fillFieldValues(user, fields, post);
        fillFieldValues(user, fields, updated);
        recordUpdate(user, postId, post, updated);
        WorkspaceNotices notices = notices(user, me);
        notifyChange(notices, post, updated);
        notices.send();
        return updated;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void deletePost(LoginVO user, Long postId) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        WorkspaceNotices notices = notices(user, me);
        delete(user, me, postId, notices);
        notices.send();
    }

    private void delete(LoginVO user, WorkspaceUserVO me, Long postId, WorkspaceNotices notices) throws Exception {
        RankedPost found = requirePost(user, me, postId, WorkspaceAccessService.LEVEL_WRITE, "삭제 권한이 없습니다.");
        if (!user.getId().equals(found.post.getWriterId()) && found.rank < WorkspaceAccessService.LEVEL_ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "삭제 권한이 없습니다.");
        }
        fillColumnName(columnsOf(user, found.post.getRoomId()), found.post);
        fillFieldValues(user, fieldSupport.load(user.getTenantId(), found.post.getRoomId()), found.post);
        Map<String, Object> params = actor(user, me);
        params.put("postId", postId);
        workspaceDAO.softDeletePost(params);
        if (changeHistory != null) {
            changeHistory.recordDelete(ChangeDoc.WORKSPACE_POST, user.getTenantId(), user.getId(), postId,
                    found.post.getDocNo(), found.post);
        }
        notices.add(found.post, WorkspaceNotices.Action.DELETED);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public WorkspacePostVO movePost(LoginVO user, Long postId, Long columnId) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        WorkspacePostVO post = requirePost(user, me, postId, WorkspaceAccessService.LEVEL_WRITE, SAVE_DENIED).post;

        List<WorkspaceColumnVO> columns = columnsOf(user, post.getRoomId());
        boolean valid = columnId == null ? columns.isEmpty() : findColumn(columns, columnId);
        if (!valid) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "이동할 수 없는 컬럼입니다.");
        }
        Map<String, Object> params = actor(user, me);
        params.put("postId", postId);
        params.put("columnId", columnId);
        workspaceDAO.updatePostColumn(params);
        WorkspacePostVO moved = loadPost(user, postId);
        fillColumnName(columns, post);
        fillColumnName(columns, moved);
        recordUpdate(user, postId, post, moved);
        WorkspaceNotices notices = notices(user, me);
        notifyChange(notices, post, moved);
        notices.send();
        return moved;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public WorkspaceCommentVO addComment(LoginVO user, Long postId, WorkspaceCommentSaveRequestVO request) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        WorkspacePostVO post = requirePost(user, me, postId, WorkspaceAccessService.LEVEL_WRITE, SAVE_DENIED).post;
        String body = sanitizeBody(request == null ? null : request.getBody());
        if (isBlank(body) && (request == null || !request.isHasAttachments())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "댓글 내용을 입력하세요.");
        }
        Long parentId = request.getParentCommentId();
        if (parentId != null && workspaceDAO.selectCommentById(commentLookup(user, postId, parentId)) == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "댓글을 찾을 수 없습니다.");
        }
        List<Long> recipients = resolveMentionRecipients(user, me, post.getRoomId(), request);
        Map<String, Object> params = actor(user, me);
        params.put("postId", postId);
        params.put("parentCommentId", parentId);
        params.put("body", body == null ? "" : body);
        Long commentId = workspaceDAO.insertComment(params);
        notifyCommentMentions(user, recipients, commentId, body);
        return loadComment(user, postId, commentId);
    }

    @Override
    public List<Long> listMentionUserIds(LoginVO user, Long roomId) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        accessService.requireRoomLevel(user, me, roomId, WorkspaceAccessService.LEVEL_READ, "");
        List<Long> result = new ArrayList<>();
        for (Long userId : roomAudience(user, roomId)) {
            if (userId != null && !userId.equals(me.getUserId())) {
                result.add(userId);
            }
        }
        return result;
    }

    private List<Long> roomAudience(LoginVO user, Long roomId) throws Exception {
        List<Long> audience = workspaceDAO.selectRoomAudienceUserIds(params(user, "roomId", roomId));
        return audience == null ? new ArrayList<Long>() : audience;
    }

    private List<Long> resolveMentionRecipients(LoginVO user, WorkspaceUserVO me, Long roomId,
            WorkspaceCommentSaveRequestVO request) throws Exception {
        List<Long> requested = request.getMentionedUserIds() == null
                ? new ArrayList<Long>() : request.getMentionedUserIds();
        boolean mentionAll = request.isMentionAll();
        if (requested.size() > 500) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "멘션 사용자 정보가 올바르지 않습니다.");
        }
        for (Long id : requested) {
            if (id == null || id <= 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "멘션 사용자 정보가 올바르지 않습니다.");
            }
        }
        if (!mentionAll && requested.isEmpty()) {
            return new ArrayList<>();
        }
        List<Long> audience = roomAudience(user, roomId);
        java.util.Set<Long> allowed = new java.util.HashSet<>(audience);
        for (Long id : requested) {
            if (!allowed.contains(id)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "방에 접근할 수 없는 사용자는 멘션할 수 없습니다.");
            }
        }
        java.util.Set<Long> recipients = new java.util.LinkedHashSet<>();
        if (mentionAll) {
            recipients.addAll(audience);
        }
        recipients.addAll(requested);
        recipients.remove(me.getUserId());
        return new ArrayList<>(recipients);
    }

    private void notifyCommentMentions(LoginVO user, List<Long> recipients, Long commentId, String body) throws Exception {
        if (recipients.isEmpty()) {
            return;
        }
        String summary = commentSummary(body);
        for (Long recipientUserId : recipients) {
            notificationService.createEvent(user.getTenantId(), recipientUserId, "WORKSPACE_COMMENT_MENTION",
                    "WORKSPACE_COMMENT", commentId, "Works 댓글에 언급되었습니다.", summary);
        }
    }

    private String commentSummary(String html) {
        String text = html == null ? "" : html.replaceAll("<[^>]*>", "").replace("&nbsp;", " ").trim();
        if (text.length() > 500) {
            text = text.substring(0, 497) + "...";
        }
        return text.isEmpty() ? "댓글이 등록되었습니다." : text;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public WorkspaceCommentVO updateComment(LoginVO user, Long postId, Long commentId, WorkspaceCommentSaveRequestVO request)
            throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        WorkspacePostVO post = requirePost(user, me, postId, WorkspaceAccessService.LEVEL_WRITE, "수정 권한이 없습니다.").post;
        WorkspaceCommentVO comment = requireComment(user, postId, commentId);
        if (comment.isDeleted()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "댓글을 찾을 수 없습니다.");
        }
        requireOwner(user, comment.getWriterId(), "수정 권한이 없습니다.");
        String body = sanitizeBody(request == null ? null : request.getBody());
        if (isBlank(body)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "댓글 내용을 입력하세요.");
        }
        List<Long> recipients = resolveMentionRecipients(user, me, post.getRoomId(), request);
        Map<String, Object> params = actor(user, me);
        params.put("postId", postId);
        params.put("commentId", commentId);
        params.put("body", body);
        workspaceDAO.updateComment(params);
        notifyCommentMentions(user, recipients, commentId, body);
        return loadComment(user, postId, commentId);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void deleteComment(LoginVO user, Long postId, Long commentId) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        int rank = requirePost(user, me, postId, WorkspaceAccessService.LEVEL_WRITE, "삭제 권한이 없습니다.").rank;
        WorkspaceCommentVO comment = requireComment(user, postId, commentId);
        if (comment.isDeleted()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "댓글을 찾을 수 없습니다.");
        }
        boolean own = user.getId().equals(comment.getWriterId());
        if (!own && rank < WorkspaceAccessService.LEVEL_ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "삭제 권한이 없습니다.");
        }
        Map<String, Object> params = actor(user, me);
        params.put("postId", postId);
        params.put("commentId", commentId);
        workspaceDAO.softDeleteComment(params);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public List<WorkspaceAttachmentVO> uploadAttachments(LoginVO user, Long postId, Long commentId, List<MultipartFile> files)
            throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        RankedPost ranked = requirePost(user, me, postId, WorkspaceAccessService.LEVEL_WRITE, SAVE_DENIED);
        Owner owner = resolveOwner(user, ranked.post, commentId);
        if (files == null || files.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "업로드할 파일이 없습니다.");
        }
        List<WorkspaceAttachmentVO> result = new ArrayList<>();
        for (MultipartFile file : files) {
            CommonFileVO saved = commonFileService.uploadFile(user.getTenantId(), owner.type, owner.id, file, user.getId());
            result.add(toAttachment(saved, postId, commentId));
        }
        return result;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void deleteAttachment(LoginVO user, Long postId, Long commentId, Long fileId) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        RankedPost ranked = requirePost(user, me, postId, WorkspaceAccessService.LEVEL_WRITE, "삭제 권한이 없습니다.");
        Owner owner = resolveOwner(user, ranked.post, commentId);
        commonFileService.deleteFile(user.getTenantId(), owner.type, owner.id, fileId);
    }

    @Override
    public void downloadAttachment(LoginVO user, Long postId, Long commentId, Long fileId, HttpServletResponse response)
            throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        requirePost(user, me, postId, WorkspaceAccessService.LEVEL_READ, "");
        Long ownerId = postId;
        String ownerType = POST_FILE_OWNER;
        if (commentId != null) {
            requireComment(user, postId, commentId);
            ownerId = commentId;
            ownerType = COMMENT_FILE_OWNER;
        }
        commonFileService.downloadFile(user.getTenantId(), ownerType, ownerId, fileId, response);
    }

    // ---- helpers -------------------------------------------------------------------------------------------

    /** 글 + 사용자 방 수준 순위. */
    private static class RankedPost {
        private final WorkspacePostVO post;
        private final int rank;

        RankedPost(WorkspacePostVO post, int rank) {
            this.post = post;
            this.rank = rank;
        }
    }

    private static class Owner {
        private final String type;
        private final Long id;

        Owner(String type, Long id) {
            this.type = type;
            this.id = id;
        }
    }

    private Owner resolveOwner(LoginVO user, WorkspacePostVO post, Long commentId) throws Exception {
        if (commentId == null) {
            requireOwner(user, post.getWriterId(), "수정 권한이 없습니다.");
            return new Owner(POST_FILE_OWNER, post.getPostId());
        }
        WorkspaceCommentVO comment = requireComment(user, post.getPostId(), commentId);
        if (comment.isDeleted()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "댓글을 찾을 수 없습니다.");
        }
        requireOwner(user, comment.getWriterId(), "수정 권한이 없습니다.");
        return new Owner(COMMENT_FILE_OWNER, commentId);
    }

    /** 글을 찾고(없으면 404) 방 수준을 확인한다. */
    private RankedPost requirePost(LoginVO user, WorkspaceUserVO me, Long postId, int minLevel, String forbiddenMessage)
            throws Exception {
        WorkspacePostVO post = postId == null ? null : workspaceDAO.selectPostById(params(user, "postId", postId));
        if (post == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "글을 찾을 수 없습니다.");
        }
        int rank = accessService.requireRoomLevel(user, me, post.getRoomId(), minLevel, forbiddenMessage);
        return new RankedPost(post, rank);
    }

    private WorkspaceCommentVO requireComment(LoginVO user, Long postId, Long commentId) throws Exception {
        WorkspaceCommentVO comment = commentId == null ? null : workspaceDAO.selectCommentById(commentLookup(user, postId, commentId));
        if (comment == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "댓글을 찾을 수 없습니다.");
        }
        return comment;
    }

    private Map<String, Object> commentLookup(LoginVO user, Long postId, Long commentId) {
        Map<String, Object> params = params(user, "postId", postId);
        params.put("commentId", commentId);
        return params;
    }

    /** 글 수정·카드 이동 이력. 바뀐 값이 없으면 이력 서비스가 기록하지 않는다. */
    private void recordUpdate(LoginVO user, Long postId, WorkspacePostVO before, WorkspacePostVO after) {
        if (changeHistory != null) {
            changeHistory.recordUpdate(ChangeDoc.WORKSPACE_POST, user.getTenantId(), user.getId(), postId,
                    before.getDocNo(), before, after);
        }
    }

    private WorkspaceNotices notices(LoginVO user, WorkspaceUserVO me) {
        return new WorkspaceNotices(workspaceDAO, notificationService, user, me.getUserId());
    }

    /** 알림은 상태나 항목 값이 바뀐 경우만. 본문·제목만 고친 것은 알리지 않는다. */
    private static void notifyChange(WorkspaceNotices notices, WorkspacePostVO before, WorkspacePostVO after)
            throws Exception {
        if (!java.util.Objects.equals(before.getColumnId(), after.getColumnId())
                || !valuesOf(before).equals(valuesOf(after))) {
            notices.add(after, WorkspaceNotices.Action.UPDATED);
        }
    }

    /** 이력에 컬럼 ID 대신 보일 상태 이름을 채운다. 저장 시점의 이름을 남긴다. */
    private void fillColumnName(List<WorkspaceColumnVO> columns, WorkspacePostVO post) {
        for (WorkspaceColumnVO column : columns) {
            if (column.getColumnId().equals(post.getColumnId())) {
                post.setColumnName(column.getName());
                return;
            }
        }
    }

    private static Map<String, Object> valuesOf(WorkspacePostVO post) {
        return WorksJson.readValues(post.getValuesJson());
    }

    private Long progressFieldId(LoginVO user, Long roomId, List<WorkspaceFieldVO> fields) throws Exception {
        if (fields.isEmpty()) {
            return null;
        }
        WorkspaceRoomVO room = workspaceDAO.selectRoomById(params(user, "roomId", roomId));
        return room == null ? null : room.getProgressFieldId();
    }

    /** 이력에 항목 ID 대신 이름과 보이는 값을 남긴다. */
    private void fillFieldValues(LoginVO user, List<WorkspaceFieldVO> fields, WorkspacePostVO post) throws Exception {
        if (!fields.isEmpty()) {
            post.setFieldValues(fieldSupport.display(user.getTenantId(), fields, valuesOf(post)));
        }
    }

    /** 응답의 항목 값과 표시 이름. 항목은 방마다 한 번만 읽는다. */
    private void fillValues(LoginVO user, List<WorkspacePostVO> posts) throws Exception {
        Map<Long, List<WorkspaceFieldVO>> byRoom = new HashMap<>();
        for (WorkspacePostVO post : posts) {
            List<WorkspaceFieldVO> fields = byRoom.get(post.getRoomId());
            if (fields == null) {
                fields = fieldSupport.load(user.getTenantId(), post.getRoomId());
                byRoom.put(post.getRoomId(), fields);
            }
            if (!fields.isEmpty()) {
                post.setValues(valuesOf(post));
                post.setLabels(fieldSupport.labels(user.getTenantId(), fields, post.getValues()));
            }
        }
    }

    private WorkspacePostVO loadPost(LoginVO user, Long postId) throws Exception {
        WorkspacePostVO post = workspaceDAO.selectPostById(params(user, "postId", postId));
        if (post == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "글을 찾을 수 없습니다.");
        }
        post.setAttachments(toAttachments(commonFileService.listFiles(user.getTenantId(), POST_FILE_OWNER, postId), postId, null));
        fillValues(user, Collections.singletonList(post));
        return post;
    }

    private WorkspaceCommentVO loadComment(LoginVO user, Long postId, Long commentId) throws Exception {
        WorkspaceCommentVO comment = requireComment(user, postId, commentId);
        if (!comment.isDeleted()) {
            comment.setAttachments(toAttachments(
                    commonFileService.listFiles(user.getTenantId(), COMMENT_FILE_OWNER, commentId), postId, commentId));
        }
        return comment;
    }

    /** 글 목록에 댓글 트리와 글·댓글 첨부를 붙인다(목록·단건 조회 공용). */
    private List<WorkspacePostVO> withCommentsAndFiles(LoginVO user, List<WorkspacePostVO> posts) throws Exception {
        List<Long> postIds = new ArrayList<>();
        for (WorkspacePostVO post : posts) {
            postIds.add(post.getPostId());
        }
        Map<String, Object> commentParams = params(user, "postIds", postIds);
        List<WorkspaceCommentVO> comments = workspaceDAO.selectComments(commentParams);
        List<Long> commentIds = new ArrayList<>();
        if (comments != null) {
            for (WorkspaceCommentVO comment : comments) {
                if (!comment.isDeleted()) {
                    commentIds.add(comment.getCommentId());
                }
            }
        }
        Map<Long, List<CommonFileVO>> postFiles = commonFileService.listFilesByOwnerIds(user.getTenantId(), POST_FILE_OWNER, postIds);
        Map<Long, List<CommonFileVO>> commentFiles = commonFileService.listFilesByOwnerIds(user.getTenantId(), COMMENT_FILE_OWNER, commentIds);

        fillValues(user, posts);
        Map<Long, WorkspacePostVO> byId = new LinkedHashMap<>();
        for (WorkspacePostVO post : posts) {
            post.setAttachments(toAttachments(postFiles.get(post.getPostId()), post.getPostId(), null));
            byId.put(post.getPostId(), post);
        }
        Map<Long, WorkspaceCommentVO> commentById = new HashMap<>();
        if (comments != null) {
            for (WorkspaceCommentVO comment : comments) {
                if (!comment.isDeleted()) {
                    comment.setAttachments(toAttachments(commentFiles.get(comment.getCommentId()), comment.getPostId(), comment.getCommentId()));
                }
                commentById.put(comment.getCommentId(), comment);
            }
            for (WorkspaceCommentVO comment : comments) {
                WorkspaceCommentVO parent = comment.getParentCommentId() == null ? null : commentById.get(comment.getParentCommentId());
                if (parent != null) {
                    parent.getReplies().add(comment);
                } else if (byId.containsKey(comment.getPostId())) {
                    byId.get(comment.getPostId()).getComments().add(comment);
                }
            }
        }
        return new ArrayList<>(byId.values());
    }

    private String encodeCursor(WorkspacePostVO last) {
        String raw = last.getCreatedAtCursor() + "|" + last.getPostId();
        return java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(raw.getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    /** 커서를 [작성 시각, 글 ID]로 푼다. 없으면 null, 형식이 틀리면 400. */
    private String[] decodeCursor(String cursor) {
        if (!StringUtils.hasText(cursor)) {
            return null;
        }
        try {
            String raw = new String(java.util.Base64.getUrlDecoder().decode(cursor.trim()), java.nio.charset.StandardCharsets.UTF_8);
            java.util.regex.Matcher matcher = CURSOR_PATTERN.matcher(raw);
            if (matcher.matches()) {
                return new String[] {matcher.group(1), matcher.group(2)};
            }
        } catch (IllegalArgumentException ignored) {
            // 아래에서 400으로 처리한다.
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, BAD_CURSOR);
    }

    private List<WorkspaceColumnVO> columnsOf(LoginVO user, Long roomId) throws Exception {
        List<WorkspaceColumnVO> columns = workspaceDAO.selectColumns(params(user, "roomId", roomId));
        return columns == null ? new ArrayList<WorkspaceColumnVO>() : columns;
    }

    private boolean findColumn(List<WorkspaceColumnVO> columns, Long columnId) {
        if (columnId == null) {
            return false;
        }
        for (WorkspaceColumnVO column : columns) {
            if (columnId.equals(column.getColumnId())) {
                return true;
            }
        }
        return false;
    }


    private void requireOwner(LoginVO user, String writerId, String message) {
        if (writerId == null || !writerId.equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, message);
        }
    }

    private String requireTitle(WorkspacePostSaveRequestVO request) {
        if (request == null || !StringUtils.hasText(request.getTitle())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "제목을 입력하세요.");
        }
        String title = request.getTitle().trim();
        if (title.length() > 200) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "제목은 200자 이하로 입력하세요.");
        }
        return title;
    }

    private String sanitizeBody(String body) {
        return body == null ? null : sanitizer.sanitizeHtml(body);
    }

    private boolean isBlank(String html) {
        if (html == null) {
            return true;
        }
        if (html.contains("<img")) {
            return false;
        }
        return html.replaceAll("<[^>]*>", "").replace("&nbsp;", " ").trim().isEmpty();
    }

    private Map<String, Object> params(LoginVO user, String key, Object value) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put(key, value);
        return params;
    }

    private Map<String, Object> actor(LoginVO user, WorkspaceUserVO me) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put("actorId", user.getId());
        params.put("actorName", StringUtils.hasText(user.getName()) ? user.getName() : me.getUserName());
        return params;
    }

    private List<WorkspaceAttachmentVO> toAttachments(List<CommonFileVO> files, Long postId, Long commentId) {
        List<WorkspaceAttachmentVO> result = new ArrayList<>();
        if (files != null) {
            for (CommonFileVO file : files) {
                result.add(toAttachment(file, postId, commentId));
            }
        }
        return result;
    }

    private WorkspaceAttachmentVO toAttachment(CommonFileVO file, Long postId, Long commentId) {
        WorkspaceAttachmentVO attachment = new WorkspaceAttachmentVO();
        attachment.setFileId(file.getFileId());
        attachment.setName(file.getFileName());
        attachment.setSize(file.getFileSize());
        attachment.setType(file.getMimeType());
        String base = API_BASE + "/posts/" + postId + (commentId == null ? "" : "/comments/" + commentId);
        attachment.setDownloadUrl(base + "/attachments/" + file.getFileId() + "/download");
        return attachment;
    }
}
