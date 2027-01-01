package egovframework.let.groupware.notification.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.groupware.notification.domain.model.NotificationVO;
import egovframework.let.groupware.notification.domain.model.PushNotificationVO;

@Repository("notificationDAO")
public class NotificationDAO extends EgovAbstractMapper {

    public Long selectUnreadCount(Map<String, Object> params) throws Exception {
        return selectOne("NotificationDAO.selectUnreadCount", params);
    }

    public List<NotificationVO> selectNotifications(Map<String, Object> params) throws Exception {
        return selectList("NotificationDAO.selectNotifications", params);
    }

    public NotificationVO selectOwnedNotification(Map<String, Object> params) throws Exception {
        return selectOne("NotificationDAO.selectOwnedNotification", params);
    }

    public int updateNotificationReadAt(Map<String, Object> params) throws Exception {
        return update("NotificationDAO.updateNotificationReadAt", params);
    }

    public int archiveNotification(Map<String, Object> params) throws Exception {
        return update("NotificationDAO.archiveNotification", params);
    }

    public int archiveReadNotifications(Map<String, Object> params) throws Exception {
        return update("NotificationDAO.archiveReadNotifications", params);
    }

    public Long selectNotificationId(Map<String, Object> params) throws Exception {
        return selectOne("NotificationDAO.selectNotificationId", params);
    }

    public PushNotificationVO selectPushNotification(Long notificationId) throws Exception {
        return selectOne("NotificationDAO.selectPushNotification", notificationId);
    }

    /** 알림과 푸시 대기열을 함께 저장하고 새로 알림을 받은 사용자 ID를 돌려준다. */
    public List<Long> insertBroadcastNotifications(Map<String, Object> params) throws Exception {
        return selectList("NotificationDAO.insertBroadcastNotifications", params);
    }

    public int insertNotification(Map<String, Object> params) throws Exception {
        return insert("NotificationDAO.insertNotification", params);
    }
}
