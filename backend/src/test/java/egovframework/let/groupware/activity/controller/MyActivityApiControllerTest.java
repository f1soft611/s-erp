package egovframework.let.groupware.activity.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.groupware.activity.domain.model.MyActivityPageVO;
import egovframework.let.groupware.activity.service.MyActivityService;

class MyActivityApiControllerTest {
    private final MyActivityService service = mock(MyActivityService.class);
    private final MyActivityApiController controller = new MyActivityApiController(new ResultVoHelper(), service);
    private final LoginVO user = new LoginVO();

    MyActivityApiControllerTest() {
        user.setTenantId(1L);
        user.setId("hong");
    }

    @Test
    void returnsItemsAndTheCursorFromTheService() throws Exception {
        MyActivityPageVO page = new MyActivityPageVO();
        page.setHasNext(true);
        page.setNextBefore("c");
        when(service.list(user, "COMMENT", "SALES", "2026-12-01", "2026-12-15", 10, "b")).thenReturn(page);

        Map<?, ?> result = (Map<?, ?>) controller
                .list("COMMENT", "SALES", "2026-12-01", "2026-12-15", 10, "b", user).getResult();

        assertThat(result.get("hasNext")).isEqualTo(true);
        assertThat(result.get("nextBefore")).isEqualTo("c");
        assertThat(result.get("resultList")).isSameAs(page.getItems());
    }

    @Test
    void rejectsAnonymousCallersWithoutCallingTheService() {
        assertThatThrownBy(() -> controller.list(null, null, null, null, 20, null, new LoginVO()))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
        verifyNoInteractions(service);
    }
}
