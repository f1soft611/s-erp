package egovframework.let.groupware.message.service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import javax.servlet.http.HttpServletResponse;
import org.springframework.web.multipart.MultipartFile;
import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.message.domain.model.DirectMessageCreateRequestVO;
import egovframework.let.groupware.message.domain.model.DirectMessageDayPageVO;
import egovframework.let.groupware.message.domain.model.DirectMessagePageVO;
import egovframework.let.groupware.message.domain.model.DirectMessageVO;

public interface DirectMessageService {
    Long unreadCount(LoginVO user) throws Exception;
    Long resolveThreadIdForNotification(LoginVO user, Long messageId) throws Exception;
    DirectMessagePageVO listThreads(LoginVO user, String folder, Integer limit,
            LocalDateTime beforeUpdatedAt, Long beforeThreadId) throws Exception;
    DirectMessageVO createThread(LoginVO user, DirectMessageCreateRequestVO request) throws Exception;
    DirectMessageDayPageVO getThread(LoginVO user, Long threadId, LocalDate beforeDate) throws Exception;
    void markThreadRead(LoginVO user, Long threadId) throws Exception;

    void hideThread(LoginVO user, Long threadId) throws Exception;
    DirectMessageVO reply(LoginVO user, Long threadId, String content) throws Exception;

    /** 파일 1개를 쪽지 1건으로 보낸다. */
    DirectMessageVO replyWithAttachment(LoginVO user, Long threadId, MultipartFile file) throws Exception;

    /** 대화 당사자에게만 첨부를 내려준다. */
    void downloadAttachment(LoginVO user, Long fileId, HttpServletResponse response) throws Exception;
}
