package egovframework.com.common.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.domain.model.CommonCommentVO;
import egovframework.com.common.domain.repository.CommentOwnerDAO;
import egovframework.com.common.domain.repository.CommonCommentDAO;
import egovframework.com.common.service.CommentOwner;
import egovframework.com.common.service.CommentOwnerRef;
import egovframework.let.system.history.service.SystemHistoryAccessGuard;

class CommentOwnerAccessServiceImplTest {

    private SystemHistoryAccessGuard guard;
    private CommentOwnerDAO ownerDao;
    private CommonCommentDAO commentDao;
    private CommentOwnerAccessServiceImpl service;
    private LoginVO user;

    @BeforeEach
    void setUp() {
        guard = mock(SystemHistoryAccessGuard.class);
        ownerDao = mock(CommentOwnerDAO.class);
        commentDao = mock(CommonCommentDAO.class);
        service = new CommentOwnerAccessServiceImpl(guard, ownerDao, commentDao);
        user = new LoginVO();
        user.setTenantId(7L);
        user.setId("u1");
    }

    private void assertStatus(String ownerType, HttpStatus status) {
        assertThatThrownBy(() -> service.requireAccess(user, ownerType, 1L))
            .isInstanceOf(ResponseStatusException.class)
            .satisfies(e -> assertThat(((ResponseStatusException) e).getStatus()).isEqualTo(status));
    }

    @Test
    void requireAccess_blocksApprovalAndWorkspaceOwners() throws Exception {
        for (String type : new String[] {"APPROVAL", "approval_comment", "WORKSPACE", " WORKSPACE_COMMENT "}) {
            assertStatus(type, HttpStatus.FORBIDDEN);
        }
        verifyNoInteractions(guard, ownerDao);
    }

    @Test
    void requireAccess_deniesUnregisteredOwnerType() throws Exception {
        assertStatus("FOO", HttpStatus.FORBIDDEN);
        verifyNoInteractions(guard, ownerDao);
    }

    @Test
    void requireAccess_allowsLegacyNotice() throws Exception {
        service.requireAccess(user, "notice", 1L);
        verifyNoInteractions(guard, ownerDao);
    }

    @Test
    void requireAccess_checksMenuReadThenExistence() throws Exception {
        when(ownerDao.selectOwnerExists(anyMap())).thenReturn(true);
        service.requireAccess(user, "SALES_ORDER", 5L);
        verify(guard).requireRead(user, "/sales/order/status");
        ArgumentCaptor<Map> captor = ArgumentCaptor.forClass(Map.class);
        verify(ownerDao).selectOwnerExists(captor.capture());
        assertThat(captor.getValue().get("tenantId")).isEqualTo(7L);
        assertThat(captor.getValue().get("ownerId")).isEqualTo(5L);
        assertThat(captor.getValue().get("ownerType")).isEqualTo("SALES_ORDER");
    }

    @Test
    void requireAccess_checksWorkStandardMenuReadAndTenantScopedExistence() throws Exception {
        when(ownerDao.selectOwnerExists(anyMap())).thenReturn(true);
        service.requireAccess(user, "WORK_STANDARD", 12L);

        verify(guard).requireRead(user, "/co/work-standard/work-standard-recipe");
        ArgumentCaptor<Map> captor = ArgumentCaptor.forClass(Map.class);
        verify(ownerDao).selectOwnerExists(captor.capture());
        assertThat(captor.getValue().get("tenantId")).isEqualTo(7L);
        assertThat(captor.getValue().get("ownerId")).isEqualTo(12L);
        assertThat(captor.getValue().get("ownerType")).isEqualTo("WORK_STANDARD");
    }

    @Test
    void requireAccess_returns404WhenDocumentMissingOrOtherTenant() throws Exception {
        when(ownerDao.selectOwnerExists(anyMap())).thenReturn(false);
        assertStatus("SALES_QUOTATION", HttpStatus.NOT_FOUND);
    }

    @Test
    void requireAccess_propagatesForbiddenFromGuard() throws Exception {
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN, "no")).when(guard).requireRead(any(LoginVO.class), anyString());
        assertStatus("SALES_STATEMENT", HttpStatus.FORBIDDEN);
        verify(ownerDao, never()).selectOwnerExists(anyMap());
    }

    @Test
    void requireAccess_returns401WithoutAuthentication() throws Exception {
        assertThatThrownBy(() -> service.requireAccess(null, "SALES_ORDER", 1L))
            .isInstanceOf(ResponseStatusException.class)
            .satisfies(e -> assertThat(((ResponseStatusException) e).getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }

    @ParameterizedTest
    @CsvSource({
        "PURCHASE_REQUEST,/materials/request/request-status",
        "PURCHASE_ORDER,/materials/order/order-status",
        "PURCHASE_ARRIVAL,/materials/arrival/arrival-status",
        "PURCHASE_RECEIPT,/materials/receipt/receipt-status",
        "PURCHASE_OUTBOUND_REQUEST,/materials/outbound/outbound-request-status",
        "QUALITY_INSPECTION,/quality/inspect/inspect-status"
    })
    void requireAccess_checksMenuReadThenExistenceForPurchaseAndQualityOwners(String ownerType, String menuPath)
            throws Exception {
        when(ownerDao.selectOwnerExists(anyMap())).thenReturn(true);
        service.requireAccess(user, ownerType, 5L);
        verify(guard).requireRead(user, menuPath);
        ArgumentCaptor<Map> captor = ArgumentCaptor.forClass(Map.class);
        verify(ownerDao).selectOwnerExists(captor.capture());
        assertThat(captor.getValue().get("tenantId")).isEqualTo(7L);
        assertThat(captor.getValue().get("ownerId")).isEqualTo(5L);
        assertThat(captor.getValue().get("ownerType")).isEqualTo(ownerType);
    }

    @Test
    void requireAccess_returns404ForPurchaseOwnerWhenDocumentMissingOrOtherTenant() throws Exception {
        when(ownerDao.selectOwnerExists(anyMap())).thenReturn(false);
        assertStatus("PURCHASE_ORDER", HttpStatus.NOT_FOUND);
    }

    @Test
    void fromName_isCaseInsensitiveAndTrims() {
        assertThat(CommentOwner.fromName("  sales_delivery_plan ")).isEqualTo(CommentOwner.SALES_DELIVERY_PLAN);
        assertThat(CommentOwner.fromName("SALES_DESTINATION")).isEqualTo(CommentOwner.SALES_DESTINATION);
        assertThat(CommentOwner.fromName("nope")).isNull();
        assertThat(CommentOwner.fromName(null)).isNull();
        assertThat(CommentOwner.SALES_DELIVERY.getMenuPath()).isEqualTo("/sales/delivery/delivery-status");
    }

    @Test
    void resolveCommentOwner_returnsRefOrThrows404() throws Exception {
        CommonCommentVO vo = new CommonCommentVO();
        vo.setOwnerType("SALES_ORDER");
        vo.setOwnerId(9L);
        vo.setCommentType("USER");
        when(commentDao.selectCommonCommentById(anyMap())).thenReturn(vo);
        CommentOwnerRef ref = service.resolveCommentOwner(7L, 3L);
        assertThat(ref.getOwnerType()).isEqualTo("SALES_ORDER");
        assertThat(ref.getOwnerId()).isEqualTo(9L);
        assertThat(ref.getCommentType()).isEqualTo("USER");

        when(commentDao.selectCommonCommentById(anyMap())).thenReturn(null);
        assertThatThrownBy(() -> service.resolveCommentOwner(7L, 4L))
            .isInstanceOf(ResponseStatusException.class)
            .satisfies(e -> assertThat(((ResponseStatusException) e).getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
    }
}
