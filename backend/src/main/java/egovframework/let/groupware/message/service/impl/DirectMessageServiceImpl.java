package egovframework.let.groupware.message.service.impl;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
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
import egovframework.let.groupware.message.domain.model.DirectMessageAttachmentVO;
import egovframework.let.groupware.message.domain.model.DirectMessageCreateRequestVO;
import egovframework.let.groupware.message.domain.model.DirectMessageDayPageVO;
import egovframework.let.groupware.message.domain.model.DirectMessagePageVO;
import egovframework.let.groupware.message.domain.model.DirectMessageVO;
import egovframework.let.groupware.message.domain.repository.DirectMessageDAO;
import egovframework.let.groupware.message.service.DirectMessageService;
import egovframework.let.groupware.notification.service.NotificationService;
import egovframework.let.groupware.realtime.RealtimeArea;
import egovframework.let.groupware.realtime.RealtimePublisher;

@Service("directMessageService")
public class DirectMessageServiceImpl implements DirectMessageService {

    private static final String FILE_OWNER = "DIRECT_MESSAGE";
    private static final long MAX_FILE_SIZE = 10L * 1024 * 1024;
    private static final int MAX_FILE_NAME_LENGTH = 200;
    private static final Set<String> BLOCKED_EXTENSIONS = new HashSet<>(Arrays.asList(
            "exe", "bat", "cmd", "com", "scr", "msi", "msp", "ps1", "vbs", "vbe", "js", "jse", "jar", "sh",
            "reg", "lnk", "hta", "wsf", "dll"));

    private final DirectMessageDAO messageDAO;
    private final NotificationService notificationService;
    private final RealtimePublisher realtime;
    private final CommonFileService fileService;

    public DirectMessageServiceImpl(DirectMessageDAO messageDAO, NotificationService notificationService,
            RealtimePublisher realtime, CommonFileService fileService) {
        this.fileService = fileService;
        this.messageDAO = messageDAO;
        this.notificationService = notificationService;
        this.realtime = realtime;
    }

    @Override
    @Transactional(readOnly = true)
    public Long unreadCount(LoginVO user) throws Exception {
        Long count = messageDAO.selectUnreadCount(ownerParams(user));
        if (count == null) {
            throw new IllegalStateException("미읽음 쪽지 수 조회 결과가 없습니다.");
        }
        return count;
    }

    @Override
    @Transactional(readOnly = true)
    public Long resolveThreadIdForNotification(LoginVO user, Long messageId) throws Exception {
        if (messageId == null || messageId <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "쪽지 ID가 올바르지 않습니다.");
        }
        Map<String, Object> params = ownerParams(user);
        params.put("messageId", messageId);
        Long threadId = messageDAO.selectThreadIdForMessage(params);
        if (threadId == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "쪽지를 찾을 수 없습니다.");
        }
        return threadId;
    }

    @Override
    @Transactional(readOnly = true)
    public DirectMessagePageVO listThreads(LoginVO user, String folder, Integer limit,
            LocalDateTime beforeUpdatedAt, Long beforeThreadId) throws Exception {
        Map<String, Object> params = ownerParams(user);
        String normalizedFolder = folder == null ? "ALL" : folder;
        int safeLimit = limit == null ? 20 : limit;
        if (!"ALL".equals(normalizedFolder) && !"INBOX".equals(normalizedFolder) && !"SENT".equals(normalizedFolder)
                || safeLimit < 1 || safeLimit > 50
                || (beforeUpdatedAt == null) != (beforeThreadId == null)
                || (beforeThreadId != null && beforeThreadId <= 0)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "쪽지함 조회 조건이 올바르지 않습니다.");
        }
        params.put("folder", normalizedFolder);
        params.put("limit", safeLimit + 1);
        params.put("beforeUpdatedAt", beforeUpdatedAt);
        params.put("beforeThreadId", beforeThreadId);
        List<DirectMessageVO> items = messageDAO.selectThreads(params);
        if (items == null) {
            throw new IllegalStateException("쪽지 대화 목록 조회 결과가 없습니다.");
        }
        boolean hasNext = items.size() > safeLimit;
        if (hasNext) {
            items = new ArrayList<>(items.subList(0, safeLimit));
        }
        DirectMessageVO last = hasNext ? items.get(items.size() - 1) : null;
        return new DirectMessagePageVO(items, hasNext,
                last == null ? null : last.getUpdatedAt(), last == null ? null : last.getThreadId());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public DirectMessageVO createThread(LoginVO user, DirectMessageCreateRequestVO request) throws Exception {
        Map<String, Object> params = ownerParams(user);
        long senderId = (Long) params.get("userId");
        if (request == null || request.getRecipientUserId() == null
                || request.getRecipientUserId() <= 0 || request.getRecipientUserId() == senderId) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "쪽지 수신자가 올바르지 않습니다.");
        }
        String content = validateContent(request.getContent());
        String subject = validateSubject(request.getSubject());
        params.put("recipientUserId", request.getRecipientUserId());
        if (!Boolean.TRUE.equals(messageDAO.selectActiveRecipient(params))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "활성 상태의 같은 테넌트 사용자만 수신자로 선택할 수 있습니다.");
        }
        params.put("participantAUserId", Math.min(senderId, request.getRecipientUserId()));
        params.put("participantBUserId", Math.max(senderId, request.getRecipientUserId()));
        params.put("subject", subject);
        Long threadId = messageDAO.insertThread(params);
        if (threadId == null) {
            throw new IllegalStateException("쪽지 대화 ID를 확인할 수 없습니다.");
        }
        return saveMessage(params, threadId, senderId, request.getRecipientUserId(), content, subject);
    }

    @Override
    @Transactional(readOnly = true)
    public DirectMessageDayPageVO getThread(LoginVO user, Long threadId, LocalDate beforeDate) throws Exception {
        Map<String, Object> params = ownerParams(user);
        params.put("threadId", requireThreadId(threadId));
        DirectMessageVO thread = messageDAO.selectThreadForParticipant(params);
        if (thread == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "쪽지 대화를 찾을 수 없습니다.");
        }
        params.put("visibleAfter", thread.getHiddenAt());
        params.put("beforeDayStart", beforeDate == null ? null : beforeDate.atStartOfDay());
        LocalDate messageDate = messageDAO.selectLatestMessageDate(params);
        if (messageDate == null) {
            return new DirectMessageDayPageVO(new ArrayList<>(), null, false);
        }
        params.put("dayStart", messageDate.atStartOfDay());
        params.put("dayEnd", messageDate.plusDays(1).atStartOfDay());
        List<DirectMessageVO> messages = messageDAO.selectThreadMessages(params);
        if (messages == null) {
            throw new IllegalStateException("쪽지 대화 메시지 조회 결과가 없습니다.");
        }
        boolean hasPrevious = Boolean.TRUE.equals(messageDAO.selectHasMessagesBefore(params));
        applyAttachments(user.getTenantId(), messages);
        return new DirectMessageDayPageVO(messages, messageDate, hasPrevious);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void markThreadRead(LoginVO user, Long threadId) throws Exception {
        Map<String, Object> params = ownerParams(user);
        params.put("threadId", requireThreadId(threadId));
        DirectMessageVO thread = messageDAO.selectThreadForParticipant(params);
        if (thread == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "쪽지 대화를 찾을 수 없습니다.");
        }
        publishReadChanges(params, thread);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void hideThread(LoginVO user, Long threadId) throws Exception {
        Map<String, Object> params = ownerParams(user);
        params.put("threadId", requireThreadId(threadId));
        DirectMessageVO thread = messageDAO.selectThreadForParticipant(params);
        if (thread == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "쪽지 대화를 찾을 수 없습니다.");
        }
        if (messageDAO.hideThreadForParticipant(params) != 1) {
            throw new IllegalStateException("쪽지 대화를 삭제할 수 없습니다.");
        }
        publishReadChanges(params, thread);
        realtime.publish((Long) params.get("tenantId"), (Long) params.get("userId"), RealtimeArea.MESSAGE);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public DirectMessageVO reply(LoginVO user, Long threadId, String rawContent) throws Exception {
        Map<String, Object> params = ownerParams(user);
        long senderId = (Long) params.get("userId");
        params.put("threadId", requireThreadId(threadId));
        DirectMessageVO thread = messageDAO.selectThreadForParticipant(params);
        if (thread == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "쪽지 대화를 찾을 수 없습니다.");
        }
        long recipientId = thread.getOtherUserId();
        return saveMessage(params, threadId, senderId, recipientId, validateContent(rawContent), thread.getSubject());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public DirectMessageVO replyWithAttachment(LoginVO user, Long threadId, MultipartFile file) throws Exception {
        Map<String, Object> params = ownerParams(user);
        long senderId = (Long) params.get("userId");
        params.put("threadId", requireThreadId(threadId));
        DirectMessageVO thread = messageDAO.selectThreadForParticipant(params);
        if (thread == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "쪽지 대화를 찾을 수 없습니다.");
        }
        String fileName = validateFile(file);
        DirectMessageVO message = saveMessage(params, threadId, senderId, thread.getOtherUserId(), fileName,
                thread.getSubject());
        // 업로드가 실패하면 예외가 전파되어 위의 쪽지·알림도 함께 롤백된다.
        message.setAttachment(toAttachment(fileService.uploadFile(user.getTenantId(), FILE_OWNER,
                message.getMessageId(), file, user.getId())));
        return message;
    }

    @Override
    public void downloadAttachment(LoginVO user, Long fileId, HttpServletResponse response) throws Exception {
        Map<String, Object> params = ownerParams(user);
        CommonFileVO file = fileId == null || fileId <= 0 ? null : fileService.findFile(user.getTenantId(), fileId);
        if (file == null || !FILE_OWNER.equals(file.getOwnerType())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "첨부파일을 찾을 수 없습니다.");
        }
        params.put("messageId", file.getOwnerId());
        if (messageDAO.selectThreadIdForMessage(params) == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "첨부파일을 찾을 수 없습니다.");
        }
        fileService.downloadFile(user.getTenantId(), FILE_OWNER, file.getOwnerId(), fileId, response);
    }

    private void applyAttachments(Long tenantId, List<DirectMessageVO> messages) throws Exception {
        if (messages.isEmpty()) {
            return;
        }
        List<Long> messageIds = new ArrayList<>();
        for (DirectMessageVO message : messages) {
            messageIds.add(message.getMessageId());
        }
        Map<Long, List<CommonFileVO>> files = fileService.listFilesByOwnerIds(tenantId, FILE_OWNER, messageIds);
        for (DirectMessageVO message : messages) {
            List<CommonFileVO> owned = files.get(message.getMessageId());
            if (owned != null && !owned.isEmpty()) {
                message.setAttachment(toAttachment(owned.get(0)));
            }
        }
    }

    private static DirectMessageAttachmentVO toAttachment(CommonFileVO file) {
        return new DirectMessageAttachmentVO(file.getFileId(), file.getFileName(), file.getFileSize(),
                file.getMimeType());
    }

    /** 검증을 통과한 파일의 경로를 뺀 이름을 돌려준다. */
    private static String validateFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "업로드할 파일이 없습니다.");
        }
        if (file.getSize() > MAX_FILE_SIZE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "첨부 파일은 10MB 이하만 보낼 수 있습니다.");
        }
        String original = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().replace('\\', '/');
        String name = original.substring(original.lastIndexOf('/') + 1).trim();
        if (name.isEmpty() || name.length() > MAX_FILE_NAME_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "파일명은 1자 이상 200자 이하여야 합니다.");
        }
        int dot = name.lastIndexOf('.');
        if (dot >= 0 && BLOCKED_EXTENSIONS.contains(name.substring(dot + 1).toLowerCase(Locale.ROOT))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "실행 파일은 보낼 수 없습니다.");
        }
        return name;
    }

    private DirectMessageVO saveMessage(Map<String, Object> params, Long threadId, long senderId,
            long recipientId, String content, String subject) throws Exception {
        params.put("threadId", threadId);
        params.put("senderUserId", senderId);
        params.put("recipientUserId", recipientId);
        params.put("content", content);
        Long messageId = messageDAO.insertMessage(params);
        if (messageId == null) {
            throw new IllegalStateException("쪽지 ID를 확인할 수 없습니다.");
        }
        if (messageDAO.updateThreadUpdatedAt(params) != 1) {
            throw new IllegalStateException("쪽지 대화의 최신 시각을 갱신할 수 없습니다.");
        }
        int summaryEnd = Math.min(content.length(), 497);
        if (summaryEnd < content.length() && Character.isHighSurrogate(content.charAt(summaryEnd - 1))
                && Character.isLowSurrogate(content.charAt(summaryEnd))) {
            summaryEnd--;
        }
        String summary = content.length() > 497 ? content.substring(0, summaryEnd) + "..." : content;
        notificationService.createEvent((Long) params.get("tenantId"), recipientId,
                "DIRECT_MESSAGE_RECEIVED", "DIRECT_MESSAGE", messageId, "새 쪽지가 도착했습니다.", summary);
        realtime.publish((Long) params.get("tenantId"), senderId, RealtimeArea.MESSAGE);
        DirectMessageVO message = new DirectMessageVO();
        message.setThreadId(threadId);
        message.setMessageId(messageId);
        message.setSenderUserId(senderId);
        message.setRecipientUserId(recipientId);
        message.setSubject(subject);
        message.setContent(content);
        return message;
    }

    private void publishReadChanges(Map<String, Object> params, DirectMessageVO thread) throws Exception {
        int messagesChanged = messageDAO.markThreadMessagesRead(params);
        int notificationsChanged = messageDAO.markThreadNotificationsRead(params);
        Long tenantId = (Long) params.get("tenantId");
        Long userId = (Long) params.get("userId");
        if (notificationsChanged > 0) {
            realtime.publish(tenantId, userId, RealtimeArea.NOTIFICATION);
        }
        if (messagesChanged > 0) {
            realtime.publish(tenantId, userId, RealtimeArea.MESSAGE);
            realtime.publish(tenantId, thread.getOtherUserId(), RealtimeArea.MESSAGE);
        }
    }

    private static String validateContent(String content) {
        if (!StringUtils.hasText(content) || content.trim().length() > 5000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "쪽지 본문은 1자 이상 5,000자 이하여야 합니다.");
        }
        return content.trim();
    }

    private static String validateSubject(String subject) {
        if (subject == null || subject.trim().isEmpty()) {
            return null;
        }
        if (subject.trim().length() > 120) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "쪽지 제목은 120자 이하여야 합니다.");
        }
        return subject.trim();
    }

    private static long requireThreadId(Long threadId) {
        if (threadId == null || threadId <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "쪽지 대화 ID가 올바르지 않습니다.");
        }
        return threadId;
    }

    private static Map<String, Object> ownerParams(LoginVO user) {
        if (user == null || user.getTenantId() == null || user.getTenantId() <= 0
                || !StringUtils.hasText(user.getUniqId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다.");
        }
        long userId;
        try {
            userId = Long.parseLong(user.getUniqId());
        } catch (NumberFormatException exception) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인 사용자 정보가 올바르지 않습니다.");
        }
        if (userId <= 0) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인 사용자 정보가 올바르지 않습니다.");
        }
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put("userId", userId);
        return params;
    }
}
