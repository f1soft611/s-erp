package egovframework.com.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.com.common.controller.CommonCommentApiController;
import egovframework.com.common.controller.CommonCommentApiController.CommonCommentCreateRequest;
import egovframework.com.common.domain.model.CommentMentionUserVO;
import egovframework.com.common.domain.model.CommonCommentVO;
import egovframework.com.common.domain.repository.CommonCommentDAO;
import egovframework.com.common.service.CommentOwnerAccessService;
import egovframework.com.common.service.impl.CommonCommentServiceImpl;
import egovframework.let.groupware.notification.service.NotificationService;

class CommonCommentMentionTest {

    private CommonCommentDAO dao;
    private NotificationService notificationService;
    private CommonCommentServiceImpl service;
    private CommentOwnerAccessService accessService;
    private ResultVoHelper helper;
    private CommonCommentApiController controller;
    private LoginVO user;

    @BeforeEach
    void setUp() throws Exception {
        dao = mock(CommonCommentDAO.class);
        notificationService = mock(NotificationService.class);
        service = new CommonCommentServiceImpl(dao, notificationService);
        accessService = mock(CommentOwnerAccessService.class);
        helper = mock(ResultVoHelper.class);
        controller = new CommonCommentApiController(helper, service, accessService);
        user = new LoginVO();
        user.setTenantId(1L);
        user.setId("login-code");
        user.setName("홍길동");
        when(dao.selectMentionCandidates(anyMap())).thenReturn(candidates());
    }

    private List<CommentMentionUserVO> candidates() {
        return Arrays.asList(candidate(10L, "나", false, true), candidate(20L, "김영업", true, false),
            candidate(30L, "이수주", false, false));
    }

    private CommentMentionUserVO candidate(Long id, String name, boolean hasDept, boolean self) {
        CommentMentionUserVO vo = new CommentMentionUserVO();
        vo.setUserId(id);
        vo.setUserNm(name);
        vo.setDepartmentNm(hasDept ? "영업팀" : null);
        vo.setSelf(self);
        return vo;
    }

    private void stubCreatedComment(long commentId) throws Exception {
        when(dao.insertCommonComment(anyMap())).thenReturn(commentId);
        CommonCommentVO persisted = new CommonCommentVO();
        persisted.setCommentId(commentId);
        persisted.setOwnerType("SALES_ORDER");
        persisted.setOwnerId(10L);
        when(dao.selectCommonCommentById(anyMap())).thenReturn(persisted);
    }

    private CommonCommentCreateRequest request(List<Long> ids, boolean all) {
        CommonCommentCreateRequest request = new CommonCommentCreateRequest();
        request.setOwnerType("SALES_ORDER");
        request.setOwnerId(10L);
        request.setContent("<p>안녕&nbsp;하세요</p>");
        request.setMentionedUserIds(ids);
        request.setMentionAll(all);
        return request;
    }

    @SuppressWarnings("unchecked")
    @Test
    void mentionUsers_returnsMenuReaders_includingSelfForHighlight() throws Exception {
        controller.listMentionUsers("SALES_ORDER", 10L, user);

        verify(accessService).requireAccess(user, "SALES_ORDER", 10L);
        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(dao).selectMentionCandidates(params.capture());
        assertThat(params.getValue().get("tenantId")).isEqualTo(1L);
        assertThat(params.getValue().get("loginCode")).isEqualTo("login-code");
        assertThat(params.getValue().get("menuPath")).isEqualTo("/sales/order/status");

        ArgumentCaptor<Map<String, Object>> body = ArgumentCaptor.forClass(Map.class);
        verify(helper).buildFromMap(body.capture(), eq(ResponseCode.SUCCESS));
        List<CommentMentionUserVO> list = (List<CommentMentionUserVO>) body.getValue().get("resultList");
        assertThat(list).extracting(CommentMentionUserVO::getUserId).containsExactly(10L, 20L, 30L);
        assertThat(list).extracting(CommentMentionUserVO::isSelf).containsExactly(true, false, false);
    }

    @Test
    void mentionUsers_rejectsLegacyOwnerType() throws Exception {
        assertStatus(() -> controller.listMentionUsers("NOTICE", 10L, user), HttpStatus.BAD_REQUEST);
        verify(dao, never()).selectMentionCandidates(anyMap());
    }

    @Test
    void update_notifiesMentionedUsersAfterSaving() throws Exception {
        stubUpdatableComment();

        controller.updateComment(77L, updateRequest(Arrays.asList(10L, 20L)), user);

        InOrder order = inOrder(dao, notificationService);
        order.verify(dao).updateCommonComment(anyMap());
        order.verify(notificationService).createEvent(eq(1L), eq(20L), eq("SALES_COMMENT_MENTION"),
            eq("SALES_COMMENT"), eq(77L), anyString(), anyString());
        verify(notificationService, times(1)).createEvent(any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void update_rejectsMentionOutsideCandidatesBeforeSaving() throws Exception {
        stubUpdatableComment();

        assertStatus(() -> controller.updateComment(77L, updateRequest(Arrays.asList(999L)), user),
            HttpStatus.BAD_REQUEST);

        verify(dao, never()).updateCommonComment(anyMap());
    }

    @Test
    void mentionCandidatesCarryProfileImage() throws Exception {
        String xml = readResource("egovframework/mapper/com/common/CommonComment_SQL_postgresql.xml");
        int start = xml.indexOf("<select id=\"selectMentionCandidates\"");
        assertThat(xml.substring(start, xml.indexOf("</select>", start))).contains("la.profile_image AS profileImage");
    }

    private void stubUpdatableComment() throws Exception {
        when(accessService.resolveCommentOwner(1L, 77L))
            .thenReturn(new egovframework.com.common.service.CommentOwnerRef("SALES_ORDER", 10L, "USER", "login-code"));
        when(dao.updateCommonComment(anyMap())).thenReturn(1);
        CommonCommentVO persisted = new CommonCommentVO();
        persisted.setCommentId(77L);
        when(dao.selectCommonCommentById(anyMap())).thenReturn(persisted);
    }

    private CommonCommentApiController.CommonCommentUpdateRequest updateRequest(List<Long> ids) {
        CommonCommentApiController.CommonCommentUpdateRequest request =
            new CommonCommentApiController.CommonCommentUpdateRequest();
        request.setContent("<p>수정</p>");
        request.setMentionedUserIds(ids);
        return request;
    }

    @Test
    void create_rejectsMentionOutsideCandidates_400() throws Exception {
        stubCreatedComment(77L);
        assertStatus(() -> controller.createComment(request(Arrays.asList(20L, 999L), false), user),
            HttpStatus.BAD_REQUEST);
        verify(dao, never()).insertCommonComment(anyMap());
        verify(notificationService, never()).createEvent(any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void create_rejectsNonPositiveOrOver500_400() throws Exception {
        for (List<Long> bad : Arrays.asList(Arrays.asList(0L), Arrays.asList(-3L),
            Arrays.asList(20L, (Long) null), tooMany())) {
            assertThatThrownBy(() -> controller.createComment(request(bad, false), user))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(e.getReason()).isEqualTo("멘션 사용자 정보가 올바르지 않습니다.");
                });
        }
        verify(dao, never()).insertCommonComment(anyMap());
    }

    private List<Long> tooMany() {
        List<Long> ids = new ArrayList<>();
        for (long i = 1; i <= 501; i++) {
            ids.add(i);
        }
        return ids;
    }

    @Test
    void create_removesSelf_andDeduplicates() throws Exception {
        stubCreatedComment(77L);
        controller.createComment(request(Arrays.asList(10L, 20L, 20L, 30L), false), user);

        verify(notificationService, times(1)).createEvent(eq(1L), eq(20L), anyString(), anyString(), eq(77L),
            anyString(), anyString());
        verify(notificationService, times(1)).createEvent(eq(1L), eq(30L), anyString(), anyString(), eq(77L),
            anyString(), anyString());
        verify(notificationService, never()).createEvent(any(), eq(10L), any(), any(), any(), any(), any());
    }

    @Test
    void create_mentionAll_notifiesAllCandidates() throws Exception {
        stubCreatedComment(77L);
        controller.createComment(request(null, true), user);

        verify(notificationService).createEvent(eq(1L), eq(20L), anyString(), anyString(), eq(77L), anyString(),
            anyString());
        verify(notificationService).createEvent(eq(1L), eq(30L), anyString(), anyString(), eq(77L), anyString(),
            anyString());
        verify(notificationService, times(2)).createEvent(any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void create_notificationFailure_doesNotRollBackComment() throws Exception {
        stubCreatedComment(77L);
        doThrow(new IllegalStateException("boom")).when(notificationService)
            .createEvent(any(), any(), any(), any(), any(), any(), any());

        controller.createComment(request(Arrays.asList(20L), false), user);

        verify(dao).insertCommonComment(anyMap());
        verify(helper).buildFromMap(anyMap(), eq(ResponseCode.SUCCESS));
    }

    @Test
    void create_notifiesAfterCommentSaved() throws Exception {
        stubCreatedComment(77L);
        controller.createComment(request(Arrays.asList(20L), false), user);
        InOrder order = inOrder(dao, notificationService);
        order.verify(dao).insertCommonComment(anyMap());
        order.verify(notificationService).createEvent(any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void create_withoutMentions_doesNotQueryCandidatesOrNotify() throws Exception {
        stubCreatedComment(77L);
        controller.createComment(request(Collections.<Long>emptyList(), false), user);
        verify(dao, never()).selectMentionCandidates(anyMap());
        verify(notificationService, never()).createEvent(any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void create_mentionOnLegacyOwnerType_400() throws Exception {
        CommonCommentCreateRequest request = request(Arrays.asList(20L), false);
        request.setOwnerType("NOTICE");
        assertStatus(() -> controller.createComment(request, user), HttpStatus.BAD_REQUEST);
        verify(dao, never()).insertCommonComment(anyMap());
    }

    @Test
    void createEvent_usesSalesCommentMentionTypes() throws Exception {
        stubCreatedComment(77L);
        controller.createComment(request(Arrays.asList(20L), false), user);

        ArgumentCaptor<String> title = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<String> summary = ArgumentCaptor.forClass(String.class);
        verify(notificationService).createEvent(eq(1L), eq(20L), eq("SALES_COMMENT_MENTION"),
            eq("SALES_COMMENT"), eq(77L), title.capture(), summary.capture());
        assertThat(title.getValue()).isEqualTo("영업 문서 댓글에 언급되었습니다.");
        assertThat(summary.getValue()).isEqualTo("안녕 하세요");
    }

    @Test
    void mentionTitleFollowsTheDocumentArea() throws Exception {
        stubCreatedComment(77L);
        CommonCommentCreateRequest request = request(Arrays.asList(20L), false);
        request.setOwnerType("purchase_order");
        controller.createComment(request, user);

        ArgumentCaptor<String> title = ArgumentCaptor.forClass(String.class);
        verify(notificationService).createEvent(eq(1L), eq(20L), eq("SALES_COMMENT_MENTION"),
            eq("SALES_COMMENT"), eq(77L), title.capture(), anyString());
        assertThat(title.getValue()).isEqualTo("구매자재 문서 댓글에 언급되었습니다.");
    }

    @Test
    void notificationMapper_joinsEveryCommentOwnerAndProductionDate() throws Exception {
        String xml = readResource("egovframework/mapper/let/groupware/notification/Notification_SQL_postgresql.xml");
        for (String id : new String[] {"selectNotifications", "selectOwnedNotification"}) {
            int start = xml.indexOf("<select id=\"" + id + "\"");
            String block = xml.substring(start, xml.indexOf("</select>", start)).replaceAll("\\s+", " ");
            for (egovframework.com.common.service.CommentOwner owner
                    : egovframework.com.common.service.CommentOwner.values()) {
                assertThat(block).contains("'" + owner.name() + "'");
            }
            assertThat(block).contains("sc.owner_type = 'PRODUCTION_PACKAGE'")
                .contains("sc.owner_type = 'PRODUCTION_BATCH'")
                .contains("to_char(COALESCE(sh.schedule_dt, pp.production_dt, pb.production_dt), 'YYYY-MM-DD') AS targetDate");
        }
    }

    @Test
    void createEvent_usesFallbackSummaryForEmptyPlainText() throws Exception {
        stubCreatedComment(77L);
        CommonCommentCreateRequest request = request(Arrays.asList(20L), false);
        request.setContent("<p>&nbsp;</p>");
        controller.createComment(request, user);

        ArgumentCaptor<String> summary = ArgumentCaptor.forClass(String.class);
        verify(notificationService).createEvent(anyLong(), eq(20L), anyString(), anyString(), anyLong(),
            anyString(), summary.capture());
        assertThat(summary.getValue()).isNotBlank();
    }

    @Test
    void createEvent_truncatesLongSummaryTo500() throws Exception {
        stubCreatedComment(77L);
        CommonCommentCreateRequest request = request(Arrays.asList(20L), false);
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 700; i++) {
            sb.append('가');
        }
        request.setContent(sb.toString());
        controller.createComment(request, user);

        ArgumentCaptor<String> summary = ArgumentCaptor.forClass(String.class);
        verify(notificationService).createEvent(anyLong(), eq(20L), anyString(), anyString(), anyLong(),
            anyString(), summary.capture());
        assertThat(summary.getValue()).hasSize(500).endsWith("...");
    }

    @Test
    void notificationMapper_returnsTargetTypeForSalesComment() throws Exception {
        String xml = readResource("egovframework/mapper/let/groupware/notification/Notification_SQL_postgresql.xml");
        for (String id : new String[] {"selectNotifications", "selectOwnedNotification"}) {
            int start = xml.indexOf("<select id=\"" + id + "\"");
            String block = xml.substring(start, xml.indexOf("</select>", start)).replaceAll("\\s+", " ");
            assertThat(block).contains("n.source_type = 'SALES_COMMENT'");
            assertThat(block).contains("sc.owner_id");
            assertThat(block).contains("sc.owner_type AS targetType");
        }
    }

    @Test
    void notificationService_acceptsSalesCommentMentionPair() throws Exception {
        egovframework.let.groupware.notification.domain.repository.NotificationDAO notificationDAO =
            mock(egovframework.let.groupware.notification.domain.repository.NotificationDAO.class);
        when(notificationDAO.insertNotification(anyMap())).thenReturn(1);
        when(notificationDAO.selectNotificationId(anyMap())).thenReturn(5L);
        egovframework.let.groupware.notification.service.impl.NotificationServiceImpl real =
            new egovframework.let.groupware.notification.service.impl.NotificationServiceImpl(notificationDAO,
                mock(egovframework.let.groupware.realtime.RealtimePublisher.class),
                mock(egovframework.let.groupware.notification.service.PushDeliveryService.class));
        real.createEvent(1L, 20L, "SALES_COMMENT_MENTION", "SALES_COMMENT", 77L, "제목", "요약");
        verify(notificationDAO).insertNotification(anyMap());
    }

    private String readResource(String path) throws Exception {
        try (InputStream in = getClass().getClassLoader().getResourceAsStream(path)) {
            assertThat(in).isNotNull();
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
            }
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    private void assertStatus(org.assertj.core.api.ThrowableAssert.ThrowingCallable action, HttpStatus status) {
        assertThatThrownBy(action).isInstanceOfSatisfying(ResponseStatusException.class,
            e -> assertThat(e.getStatus()).isEqualTo(status));
    }
}
