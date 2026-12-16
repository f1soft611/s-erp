package egovframework.com.common.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Arrays;
import java.util.Collections;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.com.common.controller.CommonReactionApiController.CommonReactionRequest;
import egovframework.com.common.domain.model.CommonBookmarkPageVO;
import egovframework.com.common.domain.model.CommonReactionStateVO;
import egovframework.com.common.service.CommonReactionService;

class CommonReactionApiControllerTest {
    private final CommonReactionService service = mock(CommonReactionService.class);
    private final CommonReactionApiController controller =
            new CommonReactionApiController(new ResultVoHelper(), service);
    private final LoginVO user = new LoginVO();

    CommonReactionApiControllerTest() {
        user.setTenantId(1L);
        user.setId("hong");
    }

    private CommonReactionRequest request(String type, Long id, String reaction, Boolean active) {
        CommonReactionRequest request = new CommonReactionRequest();
        request.setTargetType(type);
        request.setTargetId(id);
        request.setReactionType(reaction);
        request.setActive(active);
        return request;
    }

    @Test
    void setReactionDelegatesTheTargetStateAndReturnsTheItem() throws Exception {
        CommonReactionStateVO state = new CommonReactionStateVO();
        state.setLikeCount(2);
        when(service.setReaction(user, "NOTICE", 5L, "LIKE", true)).thenReturn(state);

        ResultVO result = controller.setReaction(request("NOTICE", 5L, "LIKE", true), user);

        assertThat(((Map<?, ?>) result.getResult()).get("item")).isSameAs(state);
    }

    @Test
    void rejectsIncompleteRequestsAndAnonymousUsersWithoutCallingTheService() {
        assertThatThrownBy(() -> controller.setReaction(request("NOTICE", 5L, "LIKE", null), user))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
        assertThatThrownBy(() -> controller.setReaction(request("NOTICE", 5L, "LIKE", true), new LoginVO()))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
        assertThatThrownBy(() -> controller.summarize("NOTICE", Arrays.asList(1L), null))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(service);
    }

    @Test
    void summaryReturnsTheStatesKeyedByTargetId() throws Exception {
        CommonReactionStateVO state = new CommonReactionStateVO();
        Map<Long, CommonReactionStateVO> states = Collections.singletonMap(1L, state);
        when(service.summarize(user, "NOTICE", Arrays.asList(1L, 2L))).thenReturn(states);

        ResultVO result = controller.summarize("NOTICE", Arrays.asList(1L, 2L), user);

        assertThat(((Map<?, ?>) result.getResult()).get("items")).isSameAs(states);
        verify(service).summarize(user, "NOTICE", Arrays.asList(1L, 2L));
    }
    @Test
    void bookmarkListReturnsItemsAndTheCursor() throws Exception {
        CommonBookmarkPageVO page = new CommonBookmarkPageVO();
        page.setHasNext(true);
        page.setNextBeforeReactionId(9L);
        when(service.listBookmarks(user, 20, 30L)).thenReturn(page);

        Map<?, ?> result = (Map<?, ?>) controller.listBookmarks(20, 30L, user).getResult();

        assertThat(result.get("hasNext")).isEqualTo(true);
        assertThat(result.get("nextBeforeReactionId")).isEqualTo(9L);
        assertThat(result.get("resultList")).isSameAs(page.getItems());
        assertThatThrownBy(() -> controller.listBookmarks(20, null, new LoginVO()))
                .isInstanceOf(ResponseStatusException.class);
    }
}
