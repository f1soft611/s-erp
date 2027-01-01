package egovframework.let.system.history.change.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.Collections;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.groupware.community.workspace.service.WorkspacePostService;
import egovframework.let.system.history.change.domain.model.SystemChangeHistoryRowVO;
import egovframework.let.system.history.change.domain.model.SystemChangeHistorySearchVO;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.history.change.service.SystemChangeHistoryService.ChangeHistoryPage;
import egovframework.let.system.history.service.SystemHistoryAccessGuard;

class SystemChangeHistoryApiControllerTest {

    private final SystemHistoryAccessGuard guard = mock(SystemHistoryAccessGuard.class);
    private final SystemChangeHistoryService service = mock(SystemChangeHistoryService.class);
    private final WorkspacePostService workspacePosts = mock(WorkspacePostService.class);
    private final SystemChangeHistoryApiController controller =
            new SystemChangeHistoryApiController(new ResultVoHelper(), guard, service, workspacePosts);

    private LoginVO user() {
        LoginVO user = new LoginVO();
        user.setTenantId(1L);
        user.setId("u1");
        return user;
    }

    private void stubPage() throws Exception {
        ChangeHistoryPage page = new ChangeHistoryPage(Collections.<SystemChangeHistoryRowVO>emptyList(), 0L);
        when(service.search(any(SystemChangeHistorySearchVO.class))).thenReturn(page);
        when(service.searchByDocument(any(SystemChangeHistorySearchVO.class))).thenReturn(page);
    }

    private void assertStatus(org.assertj.core.api.ThrowableAssert.ThrowingCallable call, HttpStatus status) {
        assertThatThrownBy(call).isInstanceOfSatisfying(ResponseStatusException.class,
                e -> assertThat(e.getStatus()).isEqualTo(status));
    }

    @Test
    void worksPostHistoryNeedsTheSameRoomAccessAsThePost() throws Exception {
        stubPage();
        doThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "방을 찾을 수 없습니다."))
                .when(workspacePosts).getPost(any(LoginVO.class), eq(5L));

        assertStatus(() -> controller.documentHistory("WORKSPACE_POST", 5L, null, null, user()), HttpStatus.NOT_FOUND);
        verify(service, never()).searchByDocument(any(SystemChangeHistorySearchVO.class));
    }

    @Test
    void listRequiresHistoryMenuReadAndUsesLoggedInTenant() throws Exception {
        stubPage();

        ResultVO result = controller.list("2026-12-01", "2026-12-07", null, null, null, null, null, null, user());

        verify(guard).requireRead(any(LoginVO.class));
        ArgumentCaptor<SystemChangeHistorySearchVO> captor = ArgumentCaptor.forClass(SystemChangeHistorySearchVO.class);
        verify(service).search(captor.capture());
        assertThat(captor.getValue().getTenantId()).isEqualTo(1L);
        assertThat(result.getResult()).containsKeys("resultList", "resultCnt");
    }

    @Test
    void listPassesParsedParametersAndDefaults() throws Exception {
        stubPage();

        controller.list("2026-12-01", "2026-12-07", "SALES", "SALES_ORDER", "UPDATE", "  SO-1 ", null, null, user());

        ArgumentCaptor<SystemChangeHistorySearchVO> captor = ArgumentCaptor.forClass(SystemChangeHistorySearchVO.class);
        verify(service).search(captor.capture());
        SystemChangeHistorySearchVO vo = captor.getValue();
        assertThat(vo.getFrom()).isEqualTo(LocalDate.of(2026, 12, 1));
        assertThat(vo.getTo()).isEqualTo(LocalDate.of(2026, 12, 7));
        assertThat(vo.getModuleCd()).isEqualTo("SALES");
        assertThat(vo.getDocType()).isEqualTo("SALES_ORDER");
        assertThat(vo.getActionCd()).isEqualTo("UPDATE");
        assertThat(vo.getKeyword()).isEqualTo("SO-1");
        assertThat(vo.getPage()).isEqualTo(1);
        assertThat(vo.getSize()).isEqualTo(20);
    }

    @Test
    void listCapsPageSizeAtFifty() throws Exception {
        stubPage();

        controller.list("2026-12-01", "2026-12-07", null, null, null, null, 2, 500, user());

        ArgumentCaptor<SystemChangeHistorySearchVO> captor = ArgumentCaptor.forClass(SystemChangeHistorySearchVO.class);
        verify(service).search(captor.capture());
        assertThat(captor.getValue().getSize()).isEqualTo(50);
        assertThat(captor.getValue().getPage()).isEqualTo(2);
    }

    @Test
    void unpagedListForwardsRecentFilterAndStillRequiresPermissionAndDates() throws Exception {
        stubPage();
        controller.listUnpaged("2026-12-01", "2026-12-07", null, null, null, null, true, user());
        ArgumentCaptor<SystemChangeHistorySearchVO> captor = ArgumentCaptor.forClass(SystemChangeHistorySearchVO.class);
        verify(service).search(captor.capture());
        assertThat(captor.getValue().isUnpaged()).isTrue();
        assertThat(captor.getValue().isRecentOnly()).isTrue();
        verify(guard).requireRead(any(LoginVO.class));
    }

    @Test
    void httpRoutesBothUnpagedAndLegacyRequests() throws Exception {
        stubPage();
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(user(), "test"));
        try {
            org.springframework.test.web.servlet.MockMvc mvc = MockMvcBuilders.standaloneSetup(controller)
                    .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver()).build();
            mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                    .get("/api/v1/system/history/change")
                    .param("from", "2026-12-01").param("to", "2026-12-07")
                    .param("unpaged", "true").param("recentOnly", "true"))
                    .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isOk());
            mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                    .get("/api/v1/system/history/change")
                    .param("from", "2026-12-01").param("to", "2026-12-07"))
                    .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isOk());
            ArgumentCaptor<SystemChangeHistorySearchVO> captor = ArgumentCaptor.forClass(SystemChangeHistorySearchVO.class);
            verify(service, org.mockito.Mockito.times(2)).search(captor.capture());
            assertThat(captor.getAllValues().get(0).isUnpaged()).isTrue();
            assertThat(captor.getAllValues().get(1).isUnpaged()).isFalse();
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void listRejectsInvalidInputsBeforeQuerying() throws Exception {
        assertStatus(() -> controller.list(null, "2026-12-07", null, null, null, null, null, null, user()),
                HttpStatus.BAD_REQUEST);
        assertStatus(() -> controller.list("2026-12-01", "bad", null, null, null, null, null, null, user()),
                HttpStatus.BAD_REQUEST);
        assertStatus(() -> controller.list("2026-12-08", "2026-12-07", null, null, null, null, null, null, user()),
                HttpStatus.BAD_REQUEST);
        assertStatus(() -> controller.list("2026-11-01", "2026-12-02", null, null, null, null, null, null, user()),
                HttpStatus.BAD_REQUEST);
        assertStatus(() -> controller.list("2026-12-01", "2026-12-07", null, "NOPE", null, null, null, null, user()),
                HttpStatus.BAD_REQUEST);
        assertStatus(() -> controller.list("2026-12-01", "2026-12-07", null, null, "MERGE", null, null, null, user()),
                HttpStatus.BAD_REQUEST);
        verify(service, never()).search(any(SystemChangeHistorySearchVO.class));
    }

    @Test
    void listPropagatesGuardDenial() throws Exception {
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(guard).requireRead(any(LoginVO.class));

        assertStatus(() -> controller.list("2026-12-01", "2026-12-07", null, null, null, null, null, null, user()),
                HttpStatus.FORBIDDEN);
        verify(service, never()).search(any(SystemChangeHistorySearchVO.class));
    }

    @Test
    void documentHistoryChecksTheDocumentsOwnMenuPermission() throws Exception {
        stubPage();

        ResultVO result = controller.documentHistory("SALES_ORDER", 10L, null, null, user());

        verify(guard).requireRead(any(LoginVO.class), eq("/sales/order/status"));
        verify(guard, never()).requireRead(any(LoginVO.class));
        ArgumentCaptor<SystemChangeHistorySearchVO> captor = ArgumentCaptor.forClass(SystemChangeHistorySearchVO.class);
        verify(service).searchByDocument(captor.capture());
        assertThat(captor.getValue().getTenantId()).isEqualTo(1L);
        assertThat(captor.getValue().getDocType()).isEqualTo("SALES_ORDER");
        assertThat(captor.getValue().getDocId()).isEqualTo(10L);
        assertThat(result.getResult()).containsKeys("resultList", "resultCnt");
    }

    @Test
    void documentHistoryRejectsUnknownDocTypeWith404() throws Exception {
        assertStatus(() -> controller.documentHistory("NOPE", 10L, null, null, user()), HttpStatus.NOT_FOUND);
        verify(service, never()).searchByDocument(any(SystemChangeHistorySearchVO.class));
    }

    @Test
    void documentHistoryPropagatesMenuPermissionDenial() throws Exception {
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN)).when(guard)
                .requireRead(any(LoginVO.class), eq("/sales/order/status"));

        assertStatus(() -> controller.documentHistory("SALES_ORDER", 10L, null, null, user()), HttpStatus.FORBIDDEN);
        verify(service, never()).searchByDocument(any(SystemChangeHistorySearchVO.class));
    }

    @Test
    void documentHistoryRejectsNonPositiveDocId() throws Exception {
        assertStatus(() -> controller.documentHistory("SALES_ORDER", 0L, null, null, user()), HttpStatus.BAD_REQUEST);
        verify(service, never()).searchByDocument(any(SystemChangeHistorySearchVO.class));
    }
}
