package egovframework.let.groupware.community.archive.service.impl;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;

import javax.annotation.Resource;
import javax.servlet.http.HttpServletResponse;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.egovframe.rte.fdl.property.EgovPropertyService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.domain.model.CommonFileVO;
import egovframework.com.common.service.CommonFileService;
import egovframework.let.common.dto.ListResult;
import egovframework.let.common.pagination.EgovPaginationSupport;
import egovframework.let.groupware.shared.service.GroupwareDocumentNoGenerator;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.groupware.shared.service.GroupwareDocumentNoGenerator.DocType;
import egovframework.let.groupware.community.archive.domain.model.ArchiveBoardFileVO;
import egovframework.let.groupware.community.archive.domain.model.ArchiveBoardFileItemVO;
import egovframework.let.groupware.community.archive.domain.model.ArchiveBoardFileSearchVO;
import egovframework.let.groupware.community.archive.domain.model.ArchiveBoardFileUpdateRequestVO;
import egovframework.let.groupware.community.archive.domain.model.ArchiveBoardPostSaveRequestVO;
import egovframework.let.groupware.community.archive.domain.model.ArchiveBoardPostSearchVO;
import egovframework.let.groupware.community.archive.domain.model.ArchiveBoardPostVO;
import egovframework.let.groupware.community.archive.domain.repository.ArchiveBoardDAO;
import egovframework.let.groupware.community.archive.service.ArchiveBoardService;
import egovframework.let.groupware.community.common.CommunityCategoryValidator;

@Service("archiveBoardService")
public class ArchiveBoardServiceImpl extends EgovAbstractServiceImpl implements ArchiveBoardService {
    private static final String ARCHIVE = "ARCHIVE";
    private static final List<String> ARCHIVE_FILE_TYPES = Arrays.asList(
            "DOCUMENT", "SPREADSHEET", "PRESENTATION", "PDF", "IMAGE", "VIDEO", "ARCHIVE");
    private final ArchiveBoardDAO archiveBoardDAO;
    private final CommonFileService commonFileService;
    private final CommunityCategoryValidator categoryValidator;

    @Resource(name = "propertiesService")
    private EgovPropertyService propertyService;

    private final GroupwareDocumentNoGenerator documentNoGenerator;
    private final SystemChangeHistoryService changeHistory;
    private final ArchiveMenuAccess menuAccess;

    public ArchiveBoardServiceImpl(ArchiveBoardDAO archiveBoardDAO, CommonFileService commonFileService,
            CommunityCategoryValidator categoryValidator, GroupwareDocumentNoGenerator documentNoGenerator) {
        this(archiveBoardDAO, commonFileService, categoryValidator, documentNoGenerator, null, null);
    }

    @org.springframework.beans.factory.annotation.Autowired
    public ArchiveBoardServiceImpl(ArchiveBoardDAO archiveBoardDAO, CommonFileService commonFileService,
            CommunityCategoryValidator categoryValidator, GroupwareDocumentNoGenerator documentNoGenerator,
            SystemChangeHistoryService changeHistory, ArchiveMenuAccess menuAccess) {
        this.menuAccess = menuAccess;
        this.changeHistory = changeHistory;
        this.documentNoGenerator = documentNoGenerator;
        this.archiveBoardDAO = archiveBoardDAO;
        this.commonFileService = commonFileService;
        this.categoryValidator = categoryValidator;
    }

    @Override
    public ListResult<ArchiveBoardFileItemVO> listFiles(ArchiveBoardFileSearchVO search, LoginVO user) throws Exception {
        requireAuthenticated(user);
        requireMenu(user, ArchiveMenuAccess.Action.READ);
        requireBoard();
        ArchiveBoardFileSearchVO actual = search == null ? new ArchiveBoardFileSearchVO() : search;
        String keyword = StringUtils.hasText(actual.getKeyword()) ? actual.getKeyword().trim() : null;
        String folderCode = StringUtils.hasText(actual.getFolderCode()) ? actual.getFolderCode().trim() : null;
        String uploadedFrom = normalizeDate(actual.getUploadedFrom());
        String uploadedTo = normalizeDate(actual.getUploadedTo());
        validateDateRange(uploadedFrom, uploadedTo);
        String fileType = normalizeFileType(actual.getFileType());

        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put("keyword", keyword);
        params.put("folderCode", folderCode);
        boolean favoriteOnly = actual.isFavoriteOnly();
        params.put("userId", user.getId());
        params.put("favoriteOnly", favoriteOnly);
        // 즐겨찾기 조회는 폴더와 무관하므로 "폴더 미지정 = 루트만" 조건을 끈다.
        params.put("rootOnly", folderCode == null && !favoriteOnly);
        if (uploadedFrom != null) {
            params.put("uploadedFrom", uploadedFrom);
        }
        if (uploadedTo != null) {
            params.put("uploadedTo", uploadedTo);
        }
        if (fileType != null) {
            params.put("fileType", fileType);
        }

        List<ArchiveBoardFileItemVO> files = archiveBoardDAO.selectArchiveFileList(params);
        markOwned(files, user);
        Long count = archiveBoardDAO.selectArchiveFileCount(params);
        return new ListResult<>(files == null ? new ArrayList<>() : files, count == null ? 0L : count);
    }

    @Override
    @Transactional
    public boolean setFileFavorite(Long boardFileId, boolean favorite, LoginVO user) throws Exception {
        requireAuthenticated(user);
        requireMenu(user, ArchiveMenuAccess.Action.READ);
        requireBoard();
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put("userId", user.getId());
        params.put("boardFileId", boardFileId);
        if (favorite) {
            Long exists = archiveBoardDAO.selectArchiveFileExists(params);
            if (exists == null || exists < 1) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "자료실 파일을 찾을 수 없습니다.");
            }
            archiveBoardDAO.insertArchiveFileFavorite(params);
        } else {
            archiveBoardDAO.deleteArchiveFileFavorite(params);
        }
        return favorite;
    }

    private String normalizeDate(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        String normalized = value.trim();
        try {
            LocalDate.parse(normalized);
        } catch (DateTimeParseException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "업로드 날짜를 확인해 주세요.");
        }
        return normalized;
    }

    private void validateDateRange(String uploadedFrom, String uploadedTo) {
        if (uploadedFrom == null || uploadedTo == null) {
            return;
        }
        if (LocalDate.parse(uploadedFrom).isAfter(LocalDate.parse(uploadedTo))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "시작일은 종료일보다 늦을 수 없습니다.");
        }
    }

    private String normalizeFileType(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        String normalized = value.trim().toUpperCase(Locale.ROOT);
        if ("ALL".equals(normalized)) {
            return null;
        }
        if (!ARCHIVE_FILE_TYPES.contains(normalized)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "파일 유형을 확인해 주세요.");
        }
        return normalized;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ArchiveBoardFileItemVO uploadFile(MultipartFile file, String folderCode, LoginVO user) throws Exception {
        requireMutation(user, ArchiveMenuAccess.Action.CREATE, true);
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "업로드할 파일이 없습니다.");
        }

        String rawName = file.getOriginalFilename();
        String title = StringUtils.cleanPath(Objects.toString(rawName, "")).trim();
        if (!StringUtils.hasText(title) || title.length() > 200) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "파일명을 확인해 주세요.");
        }

        String normalizedFolderCode = StringUtils.hasText(folderCode) ? folderCode.trim() : null;
        if (normalizedFolderCode != null) {
            categoryValidator.validate(user.getTenantId(), ARCHIVE, normalizedFolderCode);
        }

        Map<String, Object> insertParams = postParams(user, null);
        insertParams.put("writerId", user.getId());
        insertParams.put("writerName", user.getName());
        insertParams.put("title", title);
        insertParams.put("categoryCode", normalizedFolderCode);
        insertParams.put("contents", null);
        insertParams.put("contentsText", null);
        insertParams.put("docNo", documentNoGenerator.issue(DocType.ARCHIVE, user.getTenantId()));

        Long postId = archiveBoardDAO.insertArchivePost(insertParams);
        if (postId == null) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "자료를 저장하지 못했습니다.");
        }

        try {
            CommonFileVO uploaded = commonFileService.uploadFile(user.getTenantId(), ARCHIVE, postId, file, user.getId());
            if (uploaded == null || uploaded.getFileId() == null) {
                throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "첨부파일을 저장하지 못했습니다.");
            }
            Map<String, Object> lookup = postParams(user, postId);
            lookup.put("boardFileId", uploaded.getFileId());
            ArchiveBoardFileItemVO item = archiveBoardDAO.selectArchiveFileItemById(lookup);
            if (item == null) {
                throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "업로드 결과를 조회하지 못했습니다.");
            }
            recordCreate(user, postId);
            markOwned(Collections.singletonList(item), user);
            return item;
        } catch (Exception ex) {
            archiveBoardDAO.softDeleteArchivePost(postParams(user, postId));
            throw ex;
        }
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ArchiveBoardFileItemVO updateFile(Long boardFileId, ArchiveBoardFileUpdateRequestVO payload, LoginVO user)
            throws Exception {
        requireMutation(user, ArchiveMenuAccess.Action.UPDATE, false);
        if (boardFileId == null || payload == null || payload.getPostId() == null || !StringUtils.hasText(payload.getFileName())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "파일 정보를 확인해 주세요.");
        }

        String fileName = payload.getFileName().trim();
        if (fileName.length() > 200) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "파일명을 확인해 주세요.");
        }

        requireOwner(requirePost(payload.getPostId(), user), user);
        ArchiveBoardFileVO file = requireAttachment(payload.getPostId(), boardFileId, user);
        ArchiveBoardPostVO before = changeHistory == null ? null : snapshot(user, payload.getPostId());
        String categoryCode = StringUtils.hasText(payload.getFolderCode()) ? payload.getFolderCode().trim() : null;
        if (categoryCode != null) {
            categoryValidator.validate(user.getTenantId(), ARCHIVE, categoryCode);
        }

        Map<String, Object> params = postParams(user, payload.getPostId());
        params.put("boardFileId", boardFileId);
        params.put("fileName", fileName);
        params.put("categoryCode", categoryCode);
        archiveBoardDAO.updateArchiveFileNameAndCategory(params);
        archiveBoardDAO.updateArchivePostCategoryAndTitle(params);

        Map<String, Object> lookup = postParams(user, file.getPostId());
        lookup.put("boardFileId", boardFileId);
        ArchiveBoardFileItemVO item = archiveBoardDAO.selectArchiveFileItemById(lookup);
        if (item == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "파일을 찾을 수 없습니다.");
        }
        recordUpdate(user, payload.getPostId(), before);
        markOwned(Collections.singletonList(item), user);
        return item;
    }

    @Override
    public ListResult<ArchiveBoardPostVO> listPosts(ArchiveBoardPostSearchVO search, LoginVO user) throws Exception {
        requireAuthenticated(user);
        requireMenu(user, ArchiveMenuAccess.Action.READ);
        requireBoard();
        if (search == null) {
            search = new ArchiveBoardPostSearchVO();
        }
        search.setTenantId(user.getTenantId());
        if (search.getPageIndex() < 1 || search.getPageUnit() < 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "페이지 정보가 올바르지 않습니다.");
        }
        String category = search.getCategoryCode();
        if (category != null) {
            category = category.trim();
            categoryValidator.validate(user.getTenantId(), ARCHIVE, category);
        }
        EgovPaginationSupport.apply(search, propertyService);
        Map<String, Object> params = postParams(user, null);
        params.put("keyword", StringUtils.hasText(search.getKeyword()) ? search.getKeyword().trim() : null);
        params.put("categoryCode", category);
        params.put("firstIndex", search.getFirstIndex());
        params.put("recordCountPerPage", search.getRecordCountPerPage());
        List<ArchiveBoardPostVO> posts = archiveBoardDAO.selectArchivePostList(params);
        Long count = archiveBoardDAO.selectArchivePostCount(params);
        return new ListResult<>(posts == null ? new ArrayList<>() : posts, count == null ? 0L : count);
    }

    @Override
    public ArchiveBoardPostVO getPost(Long postId, LoginVO user) throws Exception {
        requireAuthenticated(user);
        requireMenu(user, ArchiveMenuAccess.Action.READ);
        requireBoard();
        ArchiveBoardPostVO post = requirePost(postId, user);
        List<ArchiveBoardFileVO> attachments = new ArrayList<>();
        for (CommonFileVO file : ownedFiles(postId, user)) {
            attachments.add(toArchiveFile(file));
        }
        post.setAttachments(attachments);
        post.setAttachmentCount((long) attachments.size());
        return post;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ArchiveBoardPostVO createPost(ArchiveBoardPostSaveRequestVO payload, LoginVO user) throws Exception {
        requireMutation(user, ArchiveMenuAccess.Action.CREATE, false);
        Map<String, Object> params = saveParams(null, payload, user);
        params.put("docNo", documentNoGenerator.issue(DocType.ARCHIVE, user.getTenantId()));
        Long postId = archiveBoardDAO.insertArchivePost(params);
        if (postId == null) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "자료를 저장하지 못했습니다.");
        }
        recordCreate(user, postId);
        return getPost(postId, user);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ArchiveBoardPostVO updatePost(Long postId, ArchiveBoardPostSaveRequestVO payload, LoginVO user) throws Exception {
        requireMutation(user, ArchiveMenuAccess.Action.UPDATE, false);
        ArchiveBoardPostVO before = requirePost(postId, user);
        requireOwner(before, user);
        if (archiveBoardDAO.updateArchivePost(saveParams(postId, payload, user)) != 1) {
            throw missingPost();
        }
        recordUpdate(user, postId, before);
        return getPost(postId, user);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void deletePost(Long postId, LoginVO user) throws Exception {
        requireMutation(user, ArchiveMenuAccess.Action.DELETE, false);
        requireOwner(requirePostForUpdate(postId, user), user);
        ArchiveBoardPostVO before = changeHistory == null ? null : snapshot(user, postId);
        for (CommonFileVO file : ownedFiles(postId, user)) {
            commonFileService.deleteFile(user.getTenantId(), ARCHIVE, postId, file.getFileId());
        }
        if (archiveBoardDAO.softDeleteArchivePost(postParams(user, postId)) != 1) {
            throw missingPost();
        }
        if (changeHistory != null && before != null) {
            changeHistory.recordDelete(ChangeDoc.BOARD_ARCHIVE, user.getTenantId(), user.getId(), postId,
                    before.getDocNo(), before);
        }
    }

    /** 이력 스냅샷용 자료 한 건(파일 목록 없이 게시글 행만). */
    private ArchiveBoardPostVO snapshot(LoginVO user, Long postId) throws Exception {
        return archiveBoardDAO.selectArchivePostById(postParams(user, postId));
    }

    private void recordCreate(LoginVO user, Long postId) throws Exception {
        if (changeHistory == null) {
            return;
        }
        ArchiveBoardPostVO created = snapshot(user, postId);
        if (created != null) {
            changeHistory.recordCreate(ChangeDoc.BOARD_ARCHIVE, user.getTenantId(), user.getId(), postId,
                    created.getDocNo(), created);
        }
    }

    private void recordUpdate(LoginVO user, Long postId, ArchiveBoardPostVO before) throws Exception {
        if (changeHistory == null || before == null) {
            return;
        }
        changeHistory.recordUpdate(ChangeDoc.BOARD_ARCHIVE, user.getTenantId(), user.getId(), postId,
                before.getDocNo(), before, snapshot(user, postId));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ArchiveBoardFileVO uploadAttachment(Long postId, MultipartFile file, LoginVO user) throws Exception {
        requireMutation(user, ArchiveMenuAccess.Action.UPDATE, true);
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "업로드할 파일이 없습니다.");
        }
        requireOwner(requirePostForUpdate(postId, user), user);
        CommonFileVO uploaded = commonFileService.uploadFile(user.getTenantId(), ARCHIVE, postId, file, user.getId());
        if (!isOwnedAttachment(uploaded, postId, user)) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "첨부파일을 저장하지 못했습니다.");
        }
        return toArchiveFile(uploaded);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void deleteAttachment(Long postId, Long boardFileId, LoginVO user) throws Exception {
        requireMutation(user, ArchiveMenuAccess.Action.DELETE, false);
        requireOwner(requirePost(postId, user), user);
        requireAttachment(postId, boardFileId, user);
        commonFileService.deleteFile(user.getTenantId(), ARCHIVE, postId, boardFileId);
        List<CommonFileVO> remaining = ownedFiles(postId, user);
        if (remaining.isEmpty()) {
            archiveBoardDAO.softDeleteArchivePost(postParams(user, postId));
        }
    }

    @Override
    public void downloadAttachment(Long postId, Long boardFileId, HttpServletResponse response, LoginVO user)
            throws Exception {
        requireAuthenticated(user);
        requireMenu(user, ArchiveMenuAccess.Action.READ);
        requireBoard();
        requireAttachment(postId, boardFileId, user);
        commonFileService.downloadFile(user.getTenantId(), ARCHIVE, postId, boardFileId, response);
    }

    private Map<String, Object> saveParams(Long postId, ArchiveBoardPostSaveRequestVO payload, LoginVO user)
            throws Exception {
        if (payload == null || !StringUtils.hasText(payload.getTitle())
                || payload.getTitle().trim().length() > 200 || !StringUtils.hasText(payload.getCategoryCode())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "제목과 자료 분류를 확인해 주세요.");
        }
        categoryValidator.validate(user.getTenantId(), ARCHIVE, payload.getCategoryCode());
        Map<String, Object> params = postParams(user, postId);
        params.put("title", payload.getTitle().trim());
        params.put("categoryCode", payload.getCategoryCode().trim());
        params.put("contents", payload.getContents());
        params.put("contentsText", payload.getContents());
        params.put("writerId", user.getId());
        params.put("writerName", user.getName());
        return params;
    }

    private Map<String, Object> postParams(LoginVO user, Long postId) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put("boardTypeCode", ARCHIVE);
        params.put("postId", postId);
        params.put("lastModifiedBy", user.getId());
        params.put("lastModifiedByName", user.getName());
        return params;
    }

    private ArchiveBoardPostVO requirePost(Long postId, LoginVO user) throws Exception {
        requireId(postId);
        ArchiveBoardPostVO post = archiveBoardDAO.selectArchivePostById(postParams(user, postId));
        if (post == null) {
            throw missingPost();
        }
        return post;
    }

    private ArchiveBoardPostVO requirePostForUpdate(Long postId, LoginVO user) throws Exception {
        requireId(postId);
        ArchiveBoardPostVO post = archiveBoardDAO.selectArchivePostForUpdate(postParams(user, postId));
        if (post == null) {
            throw missingPost();
        }
        return post;
    }

    private ArchiveBoardFileVO requireAttachment(Long postId, Long boardFileId, LoginVO user) throws Exception {
        requirePost(postId, user);
        requireId(boardFileId);
        Map<String, Object> params = postParams(user, postId);
        params.put("boardFileId", boardFileId);
        ArchiveBoardFileVO file = archiveBoardDAO.selectArchiveAttachmentById(params);
        if (file == null || !Objects.equals(file.getBoardFileId(), boardFileId)
                || !Objects.equals(file.getTenantId(), user.getTenantId()) || !Objects.equals(file.getPostId(), postId)
                || !ARCHIVE.equals(file.getOwnerType()) || !"ATTACHMENT".equals(file.getFileUsageType())
                || !"N".equals(file.getDeletedYn())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "첨부파일을 찾을 수 없습니다.");
        }
        return file;
    }

    private List<CommonFileVO> ownedFiles(Long postId, LoginVO user) throws Exception {
        List<CommonFileVO> files = commonFileService.listFiles(user.getTenantId(), ARCHIVE, postId);
        List<CommonFileVO> owned = new ArrayList<>();
        if (files != null) {
            for (CommonFileVO file : files) {
                if (isOwnedAttachment(file, postId, user)) {
                    owned.add(file);
                }
            }
        }
        return owned;
    }

    private boolean isOwnedAttachment(CommonFileVO file, Long postId, LoginVO user) {
        return file != null && file.getFileId() != null && Objects.equals(file.getTenantId(), user.getTenantId())
                && ARCHIVE.equals(file.getOwnerType()) && Objects.equals(file.getOwnerId(), postId)
                && "ATTACHMENT".equals(file.getFileUsageType()) && "N".equals(file.getDeletedYn());
    }

    private ArchiveBoardFileVO toArchiveFile(CommonFileVO file) {
        ArchiveBoardFileVO result = new ArchiveBoardFileVO();
        result.setBoardFileId(file.getFileId());
        result.setPostId(file.getOwnerId());
        result.setTenantId(file.getTenantId());
        result.setOwnerType(file.getOwnerType());
        result.setFileName(file.getFileName());
        result.setFileSize(file.getFileSize());
        result.setMimeType(file.getMimeType());
        result.setContentType(file.getContentType());
        result.setFileUsageType(file.getFileUsageType());
        result.setDeletedYn(file.getDeletedYn());
        result.setCreatedAt(file.getCreatedAt());
        result.setUpdatedAt(file.getUpdatedAt());
        return result;
    }

    private Map<String, Object> requireBoard() throws Exception {
        Map<String, Object> board = archiveBoardDAO.selectArchiveBoardConfig();
        if (board == null || !"Y".equals(board.get("useYn"))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "자료실을 사용할 수 없습니다.");
        }
        return board;
    }

    private void requireMutation(LoginVO user, ArchiveMenuAccess.Action action, boolean uploading) throws Exception {
        requireAuthenticated(user);
        requireMenu(user, action);
        Map<String, Object> board = requireBoard();
        Object policy = board.get("writeAuthLevel");
        if (!"ADMIN".equals(policy) && !"MEMBER".equals(policy) && !"ALL".equals(policy)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "자료실 작성 권한이 없습니다.");
        }
        if (uploading && !"Y".equals(board.get("fileUploadYn"))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "첨부파일 업로드를 사용할 수 없습니다.");
        }
    }

    /** 자료실 메뉴의 역할별 권한을 확인한다. 권한 검사기가 없는 구성은 허용하지 않는다. */
    private void requireMenu(LoginVO user, ArchiveMenuAccess.Action action) throws Exception {
        if (menuAccess == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "메뉴 권한을 확인할 수 없습니다.");
        }
        menuAccess.require(user, action);
    }

    /** 수정·삭제는 자료를 올린 본인만 할 수 있다. */
    private void requireOwner(ArchiveBoardPostVO post, LoginVO user) {
        if (post == null || !StringUtils.hasText(post.getWriterId()) || !post.getWriterId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "본인이 올린 자료만 수정·삭제할 수 있습니다.");
        }
    }

    private void markOwned(List<ArchiveBoardFileItemVO> items, LoginVO user) {
        if (items == null) {
            return;
        }
        for (ArchiveBoardFileItemVO item : items) {
            item.setOwned(StringUtils.hasText(item.getWriterId()) && item.getWriterId().equals(user.getId()));
        }
    }

    private void requireAuthenticated(LoginVO user) {
        if (user == null || user.getTenantId() == null || !StringUtils.hasText(user.getId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }

    private void requireId(Long id) {
        if (id == null || id < 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "자료 또는 첨부파일 ID가 올바르지 않습니다.");
        }
    }

    private ResponseStatusException missingPost() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "자료를 찾을 수 없습니다.");
    }
}
