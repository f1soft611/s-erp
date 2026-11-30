package egovframework.com.common.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.controller.CommonCommentApiController.CommonCommentCreateRequest;
import egovframework.com.common.domain.model.CommonCommentSearchVO;

class CommonCommentApiControllerTest {

    @Test
    void genericCommentEndpointsRejectProtectedOwnerTypes() {
        CommonCommentApiController controller = new CommonCommentApiController(null, null);
        LoginVO user = new LoginVO();
        user.setTenantId(1L);

        for (String ownerType : new String[] {"APPROVAL", "APPROVAL_COMMENT", "WORKSPACE", "WORKSPACE_COMMENT", "workspace"}) {
            CommonCommentSearchVO search = new CommonCommentSearchVO();
            search.setOwnerType(ownerType);
            search.setOwnerId(10L);
            assertForbidden(() -> controller.listComments(search, 3, null, null, user));

            CommonCommentCreateRequest request = new CommonCommentCreateRequest();
            request.setOwnerType(ownerType);
            request.setOwnerId(10L);
            request.setContent("본문");
            assertForbidden(() -> controller.createComment(request, user));
        }
    }

    private void assertForbidden(org.assertj.core.api.ThrowableAssert.ThrowingCallable action) {
        assertThatThrownBy(action)
            .isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }
}
