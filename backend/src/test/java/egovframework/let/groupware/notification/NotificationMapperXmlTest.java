package egovframework.let.groupware.notification;

import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.util.StreamUtils;

class NotificationMapperXmlTest {

    @Test
    void notificationListFiltersByOwnerTypeAndActiveStateBeforePagination() throws Exception {
        String query = selectBlock(readMapper(), "selectNotifications").replaceAll("\\s+", " ");

        assertTrue(query.contains("n.tenant_id = #{tenantId}"));
        assertTrue(query.contains("n.recipient_user_id = #{userId}"));
        assertTrue(query.contains("n.archived_at IS NULL"));
        assertTrue(query.contains("AND n.event_type = #{eventType}"));
        assertTrue(query.contains("n.notification_id &lt; #{beforeNotificationId}"));
        assertTrue(query.contains("LIMIT #{limit}"));
        assertTrue(query.contains("n.source_type IN ('APPROVAL_COMMENT', 'APPROVAL_STATUS_EVENT')"));
        assertTrue(query.contains("c.owner_type = 'APPROVAL'"));
    }


    @Test
    void workspaceCommentSourceResolvesToItsRoom() throws Exception {
        String query = selectBlock(readMapper(), "selectNotifications").replaceAll("\\s+", " ");
        assertTrue(query.contains("n.source_type = 'WORKSPACE_COMMENT'"));
        assertTrue(query.contains("wc.owner_type = 'WORKSPACE'"));
        assertTrue(query.contains("COALESCE(c.owner_id, wp.room_id, sc.owner_id, wn.app_id, rn.room_id, tr.todo_id) END AS targetId"));
        String owned = selectBlock(readMapper(), "selectOwnedNotification").replaceAll("\\s+", " ");
        assertTrue(owned.contains("COALESCE(c.owner_id, wp.room_id, sc.owner_id, wn.app_id, rn.room_id, tr.todo_id) END AS targetId"));
    }
    @Test
    void ownedNotificationResolvesApprovalWorkflowSourceToItsDocument() throws Exception {
        String query = selectBlock(readMapper(), "selectOwnedNotification").replaceAll("\\s+", " ");

        assertTrue(query.contains("n.source_type IN ('APPROVAL_COMMENT', 'APPROVAL_STATUS_EVENT')"));
        assertTrue(query.contains("c.comment_id = n.source_id"));
        assertTrue(query.contains("c.owner_type = 'APPROVAL'"));
        assertTrue(query.contains("c.owner_id, wp.room_id, sc.owner_id, wn.app_id, rn.room_id, tr.todo_id) END AS targetId"));
    }

    @Test
    void mentionFilterCoversEveryMentionEvent() throws Exception {
        String xml = readMapper();
        for (String query : new String[] {selectBlock(xml, "selectNotifications"), updateBlock(xml, "archiveReadNotifications")}) {
            assertTrue(query.contains("eventType == 'MENTION'"));
            assertTrue(query.contains("IN ('APPROVAL_COMMENT_MENTION', 'WORKSPACE_COMMENT_MENTION', 'SALES_COMMENT_MENTION')"));
        }
    }

    @Test
    void sharedScheduleSourceCarriesItsIdAndDate() throws Exception {
        for (String id : new String[] {"selectNotifications", "selectOwnedNotification"}) {
            String query = selectBlock(readMapper(), id).replaceAll("\\s+", " ");
            assertTrue(query.contains("sh.tenant_id = n.tenant_id"));
            assertTrue(query.contains("WHEN n.source_type = 'SCHEDULE' THEN n.source_id"));
            assertTrue(query.contains("AS targetDate"));
        }
    }

    @Test
    void unreadSummaryAndBulkArchiveExcludeArchivedAndUnreadRows() throws Exception {
        String xml = readMapper();
        String unreadCount = selectBlock(xml, "selectUnreadCount");
        String archiveRead = updateBlock(xml, "archiveReadNotifications").replaceAll("\\s+", " ");
        String archiveOne = updateBlock(xml, "archiveNotification").replaceAll("\\s+", " ");

        assertTrue(unreadCount.contains("read_at IS NULL"));
        assertTrue(unreadCount.contains("archived_at IS NULL"));
        assertTrue(archiveRead.contains("tenant_id = #{tenantId}"));
        assertTrue(archiveRead.contains("recipient_user_id = #{userId}"));
        assertTrue(archiveRead.contains("read_at IS NOT NULL"));
        assertTrue(archiveRead.contains("archived_at IS NULL"));
        assertTrue(archiveRead.contains("AND event_type = #{eventType}"));
        assertTrue(archiveOne.contains("COALESCE(archived_at, CURRENT_TIMESTAMP)"));
        assertTrue(archiveOne.contains("tenant_id = #{tenantId}"));
        assertTrue(archiveOne.contains("recipient_user_id = #{userId}"));
        assertTrue(archiveOne.contains("notification_id = #{notificationId}"));
    }


    @Test
    void pushEnqueueResolvesNotificationByUniqueOwnerEventSourceTuple() throws Exception {
        String xml = readMapper();
        String resolve = selectBlock(xml, "selectNotificationId").replaceAll("\\s+", " ");
        String pushState = selectBlock(xml, "selectPushNotification").replaceAll("\\s+", " ");

        assertTrue(resolve.contains("tenant_id = #{tenantId}"));
        assertTrue(resolve.contains("recipient_user_id = #{recipientUserId}"));
        assertTrue(resolve.contains("event_type = #{eventType}"));
        assertTrue(resolve.contains("source_type = #{sourceType}"));
        assertTrue(resolve.contains("source_id = #{sourceId}"));
        assertTrue(pushState.contains("notification_id = #{notificationId}"));
        assertTrue(pushState.contains("tenant_id AS tenantId"));
        assertTrue(pushState.contains("recipient_user_id AS recipientUserId"));
        assertTrue(pushState.contains("event_type AS eventType"));
        assertTrue(pushState.contains("archived_at AS archivedAt"));
    }

    private static String selectBlock(String xml, String id) {
        return block(xml, "<select id=\"" + id + "\"", "</select>", id);
    }

    private static String updateBlock(String xml, String id) {
        return block(xml, "<update id=\"" + id + "\"", "</update>", id);
    }

    private static String block(String xml, String open, String close, String id) {
        int start = xml.indexOf(open);
        if (start < 0) throw new AssertionError("mapper statement not found: " + id);
        return xml.substring(start, xml.indexOf(close, start));
    }

    private String readMapper() throws Exception {
        try (InputStream input = getClass().getClassLoader().getResourceAsStream(
                "egovframework/mapper/let/groupware/notification/Notification_SQL_postgresql.xml")) {
            if (input == null) {
                throw new IllegalStateException("Notification mapper XML not found");
            }
            return StreamUtils.copyToString(input, StandardCharsets.UTF_8);
        }
    }

    @Test
    void broadcastInsertsNotificationsAndPushOutboxInOneStatement() throws Exception {
        String query = selectBlock(readMapper(), "insertBroadcastNotifications").replaceAll("\\s+", " ");

        assertTrue(query.contains("affectData=\"true\""));
        assertTrue(query.contains("INSERT INTO public.tb_notification"));
        assertTrue(query.contains("INSERT INTO public.tb_push_outbox"));
        assertTrue(query.contains("u.tenant_id = #{tenantId}"));
        assertTrue(query.contains("u.use_at = 'Y'"));
        assertTrue(query.contains("la.use_at = 'Y'"));
        assertTrue(query.contains("la.login_code &lt;&gt; #{excludeLoginCode}"));
        assertTrue(query.contains("ON CONFLICT"));
    }

    @Test
    void noticeNotificationsCarryThePostIdAndHideDeletedPosts() throws Exception {
        String xml = readMapper();
        for (String id : new String[] {"selectNotifications", "selectOwnedNotification"}) {
            assertTrue(selectBlock(xml, id).contains("WHEN n.source_type = 'NOTICE' THEN n.source_id"));
        }
        String all = xml.replaceAll("\\s+", " ");
        assertTrue(all.contains("n.source_type = 'NOTICE' AND EXISTS"));
        assertTrue(all.contains("np.is_deleted = 'Y'"));
    }
}
