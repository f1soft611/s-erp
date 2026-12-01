package egovframework.com.common.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Collections;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.com.common.domain.model.CommonMailHistorySearchVO;
import egovframework.com.common.service.CommonMailHistoryService;
import egovframework.com.common.service.CommonMailHistoryService.HistoryPage;

class CommonMailHistoryApiControllerTest {

    private LoginVO user(String roleCode) {
        LoginVO user = new LoginVO();
        user.setTenantId(7L);
        user.setId("u");
        user.setRoleCode(roleCode);
        return user;
    }

    @Test
    void rejectsUnauthenticatedAndNonAdminUsers() {
        CommonMailHistoryService service = mock(CommonMailHistoryService.class);
        CommonMailHistoryApiController controller =
                new CommonMailHistoryApiController(new ResultVoHelper(), service);

        assertThatThrownBy(() -> controller.list(new CommonMailHistorySearchVO(), null))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
        assertThatThrownBy(() -> controller.list(new CommonMailHistorySearchVO(), user("TENANT_USER")))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void alwaysScopesTheQueryToTheLoginUsersTenant() throws Exception {
        CommonMailHistoryService service = mock(CommonMailHistoryService.class);
        when(service.list(any())).thenReturn(new HistoryPage(Collections.emptyList(), 0));
        CommonMailHistoryApiController controller =
                new CommonMailHistoryApiController(new ResultVoHelper(), service);
        CommonMailHistorySearchVO search = new CommonMailHistorySearchVO();
        search.setTenantId(999L);

        ResultVO result = controller.list(search, user("TENANT_ADMIN"));

        ArgumentCaptor<CommonMailHistorySearchVO> captor = ArgumentCaptor.forClass(CommonMailHistorySearchVO.class);
        verify(service).list(captor.capture());
        assertThat(captor.getValue().getTenantId()).isEqualTo(7L);
        assertThat(result.getResult()).containsKeys("resultList", "resultCnt");
    }

    @Test
    void invalidSearchInputIsAClientError() throws Exception {
        CommonMailHistoryService service = mock(CommonMailHistoryService.class);
        when(service.list(any())).thenThrow(new IllegalArgumentException("조회 기간 형식이 올바르지 않습니다."));
        CommonMailHistoryApiController controller =
                new CommonMailHistoryApiController(new ResultVoHelper(), service);

        assertThatThrownBy(() -> controller.list(new CommonMailHistorySearchVO(), user("TENANT_ADMIN")))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
    }
}
