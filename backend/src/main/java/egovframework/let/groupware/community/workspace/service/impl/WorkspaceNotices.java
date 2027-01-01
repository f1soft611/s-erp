package egovframework.let.groupware.community.workspace.service.impl;

import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.works.service.impl.WorksJson;
import egovframework.let.groupware.community.workspace.domain.model.WorkspacePostVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceRoomVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.notification.service.NotificationService;

/**
 * 방 알림. 한 번의 저장에서 생긴 변경을 모아 사람마다 1건만 보낸다.
 * 등록은 담당자에게, 수정·삭제는 담당자와 작성자에게. 본인과 방을 볼 수 없는 사람은 뺀다.
 */
final class WorkspaceNotices {

    enum Action {
        CREATED("등록"), UPDATED("수정"), DELETED("삭제");

        private final String label;

        Action(String label) {
            this.label = label;
        }
    }

    private static final int MAX_SUMMARY = 500;

    private final WorkspaceDAO workspaceDAO;
    private final NotificationService notificationService;
    private final LoginVO user;
    private final Long actorUserId;
    private final Map<Long, WorkspaceRoomVO> rooms = new HashMap<>();
    private final Map<Long, List<Entry>> byUser = new LinkedHashMap<>();

    private static final class Entry {
        private final WorkspaceRoomVO room;
        private final WorkspacePostVO post;
        private final Action action;

        private Entry(WorkspaceRoomVO room, WorkspacePostVO post, Action action) {
            this.room = room;
            this.post = post;
            this.action = action;
        }
    }

    WorkspaceNotices(WorkspaceDAO workspaceDAO, NotificationService notificationService, LoginVO user,
            Long actorUserId) {
        this.workspaceDAO = workspaceDAO;
        this.notificationService = notificationService;
        this.user = user;
        this.actorUserId = actorUserId;
    }

    void add(WorkspacePostVO post, Action action) throws Exception {
        WorkspaceRoomVO room = room(post.getRoomId());
        if (room == null || !room.isNotify()) {
            return;
        }
        Set<Long> recipients = new LinkedHashSet<>();
        Long assignee = assignee(room, post);
        if (assignee != null) {
            recipients.add(assignee);
        }
        if (action != Action.CREATED) {
            Map<String, Object> params = params("loginCode", post.getWriterId());
            Long writer = workspaceDAO.selectUserIdByLoginCode(params);
            if (writer != null) {
                recipients.add(writer);
            }
        }
        recipients.remove(actorUserId);
        for (Long recipient : recipients) {
            List<Entry> entries = byUser.get(recipient);
            if (entries == null) {
                entries = new java.util.ArrayList<>();
                byUser.put(recipient, entries);
            }
            entries.add(new Entry(room, post, action));
        }
    }

    void send() throws Exception {
        Map<Long, Set<Long>> audiences = new HashMap<>();
        for (Map.Entry<Long, List<Entry>> mine : byUser.entrySet()) {
            List<Entry> entries = mine.getValue();
            Entry first = entries.get(0);
            Long roomId = first.room.getRoomId();
            Set<Long> audience = audiences.get(roomId);
            if (audience == null) {
                List<Long> readers = workspaceDAO.selectRoomAudienceUserIds(params("roomId", roomId));
                audience = readers == null ? new HashSet<Long>() : new HashSet<>(readers);
                audiences.put(roomId, audience);
            }
            if (!audience.contains(mine.getKey())) {
                continue;
            }
            Map<String, Object> params = params("roomId", roomId);
            // 여러 건이거나 지운 글이면 방만 연다.
            params.put("postId",
                    entries.size() == 1 && first.action != Action.DELETED ? first.post.getPostId() : null);
            Long notifyId = workspaceDAO.insertNotify(params);
            notificationService.createEvent(user.getTenantId(), mine.getKey(), "WORKSPACE_POST_CHANGED",
                    "WORKSPACE_EVENT", notifyId, "Works 방 알림", summary(entries));
        }
    }

    private String summary(List<Entry> entries) {
        Entry first = entries.get(0);
        StringBuilder text = new StringBuilder(first.room.getName()).append(": ");
        if (entries.size() == 1) {
            text.append(first.action.label).append(" · ").append(first.post.getTitle());
        } else {
            text.append(entries.size()).append("건 (");
            String separator = "";
            for (Action action : Action.values()) {
                int count = 0;
                for (Entry entry : entries) {
                    if (entry.action == action) {
                        count++;
                    }
                }
                if (count > 0) {
                    text.append(separator).append(action.label).append(' ').append(count);
                    separator = ", ";
                }
            }
            text.append(')');
        }
        return text.length() > MAX_SUMMARY ? text.substring(0, MAX_SUMMARY) : text.toString();
    }

    private WorkspaceRoomVO room(Long roomId) throws Exception {
        if (!rooms.containsKey(roomId)) {
            rooms.put(roomId, workspaceDAO.selectRoomById(params("roomId", roomId)));
        }
        return rooms.get(roomId);
    }

    private static Long assignee(WorkspaceRoomVO room, WorkspacePostVO post) {
        if (room.getAssigneeFieldId() == null) {
            return null;
        }
        Object value = WorksJson.readValues(post.getValuesJson()).get("f" + room.getAssigneeFieldId());
        return value instanceof Number ? ((Number) value).longValue() : null;
    }

    private Map<String, Object> params(String key, Object value) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put(key, value);
        return params;
    }
}
