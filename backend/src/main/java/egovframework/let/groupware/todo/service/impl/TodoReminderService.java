package egovframework.let.groupware.todo.service.impl;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import egovframework.let.groupware.notification.service.NotificationService;
import egovframework.let.groupware.todo.domain.model.TodoReminderVO;
import egovframework.let.groupware.todo.domain.repository.TodoDAO;

/** 지금 연결된 DB에서 알림 시각이 된 할 일을 알린다. */
@Service
public class TodoReminderService {
    public static final int BATCH = 200;

    private final TodoDAO dao;
    private final NotificationService notifications;

    public TodoReminderService(TodoDAO dao, NotificationService notifications) {
        this.dao = dao;
        this.notifications = notifications;
    }

    /** 서버가 꺼져 놓친 것은 오늘 것만 보낸다. */
    @Transactional(readOnly = true)
    public List<TodoReminderVO> due(List<Long> excludedTenantIds) {
        String now = TodoRemind.now();
        return dao.selectDueReminders(now, now.substring(0, 10) + " 00:00", excludedTenantIds, BATCH);
    }

    /** 발송 기록을 넣은 요청만 알린다. 알림 생성이 실패하면 기록도 되돌아가 다음 주기에 다시 보낸다. */
    @Transactional(rollbackFor = Exception.class)
    public void send(TodoReminderVO due) throws Exception {
        Long remindId = dao.insertReminder(due);
        if (remindId == null) {
            return;
        }
        String summary = due.getTitle() + " · " + due.getRemindAt().substring(11);
        notifications.createEvent(due.getTenantId(), due.getUserId(), "TODO_REMINDER", "TODO_REMINDER", remindId,
                "할 일 알림", summary.length() > 500 ? summary.substring(0, 500) : summary);
    }
}
