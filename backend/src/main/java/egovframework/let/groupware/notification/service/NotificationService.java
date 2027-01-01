package egovframework.let.groupware.notification.service;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.notification.domain.model.NotificationPageVO;
import egovframework.let.groupware.notification.domain.model.NotificationVO;

public interface NotificationService {

    void createEvent(Long tenantId, Long recipientUserId, String eventType, String sourceType,
            Long sourceId, String title, String summary) throws Exception;

    /** 테넌트의 사용 중 계정 전원(excludeLoginCode 제외)에게 인원수와 상관없이 한 번의 저장으로 알린다. */
    void broadcast(Long tenantId, String excludeLoginCode, String eventType, String sourceType,
            Long sourceId, String title, String summary) throws Exception;

    Long unreadCount(LoginVO user) throws Exception;

    NotificationPageVO list(LoginVO user, Integer limit, Long beforeNotificationId, Boolean unreadOnly,
            String eventType)
            throws Exception;

    void archiveNotification(LoginVO user, Long notificationId) throws Exception;

    int archiveReadNotifications(LoginVO user, String eventType) throws Exception;

    NotificationVO markRead(LoginVO user, Long notificationId) throws Exception;
}
