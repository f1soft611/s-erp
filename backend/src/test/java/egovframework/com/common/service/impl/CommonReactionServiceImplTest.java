package egovframework.com.common.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.domain.model.CommonBookmarkItemVO;
import egovframework.com.common.domain.model.CommonBookmarkPageVO;
import egovframework.com.common.domain.model.CommonReactionStateVO;
import egovframework.com.common.domain.repository.CommonReactionDAO;
import egovframework.com.common.service.ShortLinkContentAccess;

class CommonReactionServiceImplTest {
    private final CommonReactionDAO dao = mock(CommonReactionDAO.class);
    private final ShortLinkContentAccess access = mock(ShortLinkContentAccess.class);
    private final CommonReactionServiceImpl service = new CommonReactionServiceImpl(dao, access);
    private final LoginVO user = new LoginVO();

    CommonReactionServiceImplTest() {
        user.setTenantId(71L);
        user.setId("hong");
    }

    private CommonReactionStateVO state(long id, int likes, boolean liked, boolean bookmarked) {
        CommonReactionStateVO vo = new CommonReactionStateVO();
        vo.setTargetId(id);
        vo.setLikeCount(likes);
        vo.setLiked(liked);
        vo.setBookmarked(bookmarked);
        return vo;
    }

    @Test
    void activatingChecksReadAccessThenInsertsForTheLoginUserAndReturnsTheFreshState() throws Exception {
        when(dao.selectReactionSummary(anyMap())).thenReturn(Arrays.asList(state(5L, 3, true, false)));

        CommonReactionStateVO result = service.setReaction(user, "NOTICE", 5L, "LIKE", true);

        InOrder order = inOrder(access, dao);
        order.verify(access).requireReadable(user, "NOTICE", 5L);
        ArgumentCaptor<Map<String, Object>> insert = ArgumentCaptor.forClass(Map.class);
        order.verify(dao).insertReaction(insert.capture());
        assertThat(insert.getValue()).containsEntry("tenantId", 71L).containsEntry("targetType", "NOTICE")
                .containsEntry("targetId", 5L).containsEntry("reactionType", "LIKE").containsEntry("userId", "hong");
        verify(dao, never()).deleteReaction(anyMap());
        assertThat(result.getTargetType()).isEqualTo("NOTICE");
        assertThat(result.getLikeCount()).isEqualTo(3);
        assertThat(result.isLiked()).isTrue();
    }

    @Test
    void deactivatingDeletesOnlyTheCallersOwnRow() throws Exception {
        when(dao.selectReactionSummary(anyMap())).thenReturn(Collections.<CommonReactionStateVO>emptyList());

        CommonReactionStateVO result = service.setReaction(user, "WORKSPACE_POST", 8L, "BOOKMARK", false);

        ArgumentCaptor<Map<String, Object>> delete = ArgumentCaptor.forClass(Map.class);
        verify(dao).deleteReaction(delete.capture());
        assertThat(delete.getValue()).containsEntry("userId", "hong").containsEntry("reactionType", "BOOKMARK")
                .containsEntry("tenantId", 71L);
        verify(dao, never()).insertReaction(anyMap());
        assertThat(result.getLikeCount()).isZero();
        assertThat(result.isLiked()).isFalse();
        assertThat(result.isBookmarked()).isFalse();
    }

    @Test
    void rejectsUnknownTargetOrReactionTypeBeforeTouchingAnything() throws Exception {
        assertThatThrownBy(() -> service.setReaction(user, "SALES_ORDER", 1L, "LIKE", true))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
        assertThatThrownBy(() -> service.setReaction(user, "NOTICE", 1L, "LOVE", true))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
        assertThatThrownBy(() -> service.setReaction(user, "UNKNOWN", 1L, "BOOKMARK", true))
                .isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.setReaction(user, "NOTICE", null, "LIKE", true))
                .isInstanceOf(ResponseStatusException.class);
        verify(dao, never()).insertReaction(anyMap());
    }

    @Test
    void doesNotWriteWhenTheDocumentIsNotReadable() throws Exception {
        org.mockito.Mockito.doThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "x"))
                .when(access).requireReadable(user, "DOCUMENT", 9L);

        assertThatThrownBy(() -> service.setReaction(user, "DOCUMENT", 9L, "LIKE", true))
                .isInstanceOf(ResponseStatusException.class);
        verify(dao, never()).insertReaction(anyMap());
    }

    @Test
    void summaryFillsZeroStateForIdsWithoutRowsAndKeepsRequestedOrder() throws Exception {
        when(dao.selectReactionSummary(anyMap())).thenReturn(Arrays.asList(state(2L, 4, false, true)));

        Map<Long, CommonReactionStateVO> result = service.summarize(user, "NOTICE", Arrays.asList(1L, 2L));

        assertThat(new ArrayList<Long>(result.keySet())).containsExactly(1L, 2L);
        assertThat(result.get(1L).getLikeCount()).isZero();
        assertThat(result.get(1L).isLiked()).isFalse();
        assertThat(result.get(2L).getLikeCount()).isEqualTo(4);
        assertThat(result.get(2L).isBookmarked()).isTrue();
        ArgumentCaptor<Map<String, Object>> query = ArgumentCaptor.forClass(Map.class);
        verify(dao).selectReactionSummary(query.capture());
        assertThat(query.getValue()).containsEntry("tenantId", 71L).containsEntry("userId", "hong")
                .containsEntry("targetType", "NOTICE");
    }

    @Test
    void summaryRejectsMoreThan100IdsAndEmptyInputSkipsTheQuery() throws Exception {
        List<Long> many = new ArrayList<Long>();
        for (long i = 1; i <= 101; i++) {
            many.add(i);
        }
        assertThatThrownBy(() -> service.summarize(user, "NOTICE", many))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
        assertThat(service.summarize(user, "NOTICE", Collections.<Long>emptyList())).isEmpty();
        verify(dao, never()).selectReactionSummary(anyMap());
    }

    private CommonBookmarkItemVO bookmark(long reactionId, String type, long id, String title, boolean available) {
        CommonBookmarkItemVO vo = new CommonBookmarkItemVO();
        vo.setReactionId(reactionId);
        vo.setTargetType(type);
        vo.setTargetId(id);
        vo.setTitle(title);
        vo.setAvailable(available);
        return vo;
    }

    @Test
    void bookmarksAreQueriedForTheCallerOnlyAndPagedWithAnExtraRowProbe() throws Exception {
        when(dao.selectBookmarks(anyMap())).thenReturn(Arrays.asList(
                bookmark(30L, "NOTICE", 1L, "공지", true),
                bookmark(20L, "WORKSPACE_POST", 2L, "협업 글", true),
                bookmark(10L, "DOCUMENT", 3L, "문서", true)));

        CommonBookmarkPageVO page = service.listBookmarks(user, 2, 50L);

        ArgumentCaptor<Map<String, Object>> query = ArgumentCaptor.forClass(Map.class);
        verify(dao).selectBookmarks(query.capture());
        assertThat(query.getValue()).containsEntry("tenantId", 71L).containsEntry("userId", "hong")
                .containsEntry("limit", 3).containsEntry("beforeReactionId", 50L);
        assertThat(page.getItems()).hasSize(2);
        assertThat(page.isHasNext()).isTrue();
        assertThat(page.getNextBeforeReactionId()).isEqualTo(20L);
    }

    @Test
    void lastPageHasNoCursor() throws Exception {
        when(dao.selectBookmarks(anyMap())).thenReturn(Arrays.asList(bookmark(30L, "NOTICE", 1L, "공지", true)));

        CommonBookmarkPageVO page = service.listBookmarks(user, 20, null);

        assertThat(page.isHasNext()).isFalse();
        assertThat(page.getNextBeforeReactionId()).isNull();
    }

    @Test
    void hidesTheTitleWhenTheDocumentIsGoneOrNoLongerReadable() throws Exception {
        when(dao.selectBookmarks(anyMap())).thenReturn(Arrays.asList(
                bookmark(30L, "NOTICE", 1L, "읽을 수 있음", true),
                bookmark(20L, "WORKSPACE_POST", 2L, "권한 없음", true),
                bookmark(10L, "DOCUMENT", 3L, null, false)));
        org.mockito.Mockito.doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN, "x"))
                .when(access).requireReadable(user, "WORKSPACE_POST", 2L);

        List<CommonBookmarkItemVO> items = service.listBookmarks(user, 20, null).getItems();

        assertThat(items.get(0).isAvailable()).isTrue();
        assertThat(items.get(0).getTitle()).isEqualTo("읽을 수 있음");
        assertThat(items.get(1).isAvailable()).isFalse();
        assertThat(items.get(1).getTitle()).isNull();
        assertThat(items.get(2).isAvailable()).isFalse();
        verify(access, never()).requireReadable(user, "DOCUMENT", 3L);
    }

    @Test
    void rejectsAnOutOfRangeLimit() {
        assertThatThrownBy(() -> service.listBookmarks(user, 0, null)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.listBookmarks(user, 51, null)).isInstanceOf(ResponseStatusException.class);
    }
}
