package egovframework.com.common.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.doThrow;

import java.util.Collections;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.domain.model.CommonShortLinkVO;
import egovframework.com.common.domain.repository.CommonShortLinkDAO;
import egovframework.com.common.service.ShareCredentialGenerator;
import egovframework.com.common.service.ShortLinkContentAccess;

class CommonShortLinkServiceImplTest {
    private final CommonShortLinkDAO dao = mock(CommonShortLinkDAO.class);
    private final ShareCredentialGenerator generator = mock(ShareCredentialGenerator.class);
    private final ShortLinkContentAccess access = mock(ShortLinkContentAccess.class);
    private final CommonShortLinkServiceImpl service = new CommonShortLinkServiceImpl(dao, generator, access);

    @Test
    void retriesCollidingCodeAndChecksReadPermissionBeforeIssuing() throws Exception {
        LoginVO user = user(11L);
        String first = "AAAAAAAAAAAAAAAAAAAAAA";
        String second = "BBBBBBBBBBBBBBBBBBBBBA";
        when(generator.newShortToken()).thenReturn(first, second);
        when(dao.insertInternal(first, 11L, "SALES_ORDER", 42L, "user")).thenReturn(0);
        when(dao.insertInternal(second, 11L, "SALES_ORDER", 42L, "user")).thenReturn(1);

        assertThat(service.issueInternal(user, "SALES_ORDER", 42L)).isEqualTo(second);
        verify(access).requireReadable(user, "SALES_ORDER", 42L);
    }

    @Test
    void refusesInternalLinkFromAnotherTenantWithoutCheckingItsDocument() throws Exception {
        CommonShortLinkVO row = new CommonShortLinkVO();
        row.setLinkScope("INTERNAL");
        row.setTenantId(22L);
        row.setContentType("SALES_ORDER");
        row.setContentId(42L);
        when(dao.findByCode("AAAAAAAAAAAAAAAAAAAAAA")).thenReturn(row);

        assertThatThrownBy(() -> service.resolveInternal(user(11L), "AAAAAAAAAAAAAAAAAAAAAA"))
                .isInstanceOf(ResponseStatusException.class);
        verify(access, times(0)).requireReadable(org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any());
    }

    @Test
    void hidesPermissionDenialsAsUnavailableOnResolution() throws Exception {
        CommonShortLinkVO row = new CommonShortLinkVO();
        row.setLinkScope("INTERNAL");
        row.setTenantId(11L);
        row.setContentType("SALES_ORDER");
        row.setContentId(42L);
        LoginVO user = user(11L);
        when(dao.findByCode("AAAAAAAAAAAAAAAAAAAAAA")).thenReturn(row);
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN))
                .when(access).requireReadable(user, "SALES_ORDER", 42L);

        assertThatThrownBy(() -> service.resolveInternalDetails(user, "AAAAAAAAAAAAAAAAAAAAAA"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> assertThat(((ResponseStatusException) error).getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void doesNotResolveMalformedOrNonCanonicalCodes() throws Exception {
        assertThatThrownBy(() -> service.resolveInternal(user(11L), "AAAAAAAAAAAAAAAAAAAAAB"))
                .isInstanceOf(ResponseStatusException.class);
        verify(dao, times(0)).findByCode(org.mockito.ArgumentMatchers.any());
    }

    @Test
    void resolvesAuthorizedOrderToItsStatusPage() throws Exception {
        CommonShortLinkVO row = new CommonShortLinkVO();
        row.setLinkScope("INTERNAL");
        row.setTenantId(11L);
        row.setContentType("SALES_ORDER");
        row.setContentId(42L);
        when(dao.findByCode("AAAAAAAAAAAAAAAAAAAAAA")).thenReturn(row);

        assertThat(service.resolveInternalDetails(user(11L), "AAAAAAAAAAAAAAAAAAAAAA"))
                .containsEntry("destination", "/sales/order/status?salesOrderId=42");
    }

    @ParameterizedTest
    @CsvSource({
        "DOCUMENT,/groupware/doc/write?documentId=42",
        "NOTICE,/groupware/community/notice?dashboardPostId=42",
        "WORKSPACE_POST,/groupware/community/workspace?workspacePostId=42",
        "SALES_QUOTATION,/sales/quotation/quotation-status?quotationId=42",
        "SALES_ORDER,/sales/order/status?salesOrderId=42",
        "SALES_DELIVERY_PLAN,/sales/delivery-plan/delivery-plan-status?deliveryPlanId=42",
        "SALES_DELIVERY,/sales/delivery/delivery-status?deliveryId=42",
        "SALES_STATEMENT,/sales/delivery/statement-status?statementId=42",
        "PURCHASE_REQUEST,/materials/request/request-status?purchaseRequestId=42",
        "PURCHASE_ORDER,/materials/order/order-status?purchaseOrderId=42",
        "PURCHASE_ARRIVAL,/materials/arrival/arrival-status?purchaseArrivalId=42",
        "PURCHASE_RECEIPT,/materials/receipt/receipt-status?purchaseReceiptId=42",
        "PURCHASE_OUTBOUND_REQUEST,/materials/outbound/outbound-request-status?purchaseOutboundRequestId=42",
        "QUALITY_INSPECTION,/quality/inspect/inspect-status?qualityInspectionId=42",
        "WORK_STANDARD,/co/work-standard/work-standard-status?workStandardId=42",
        "STOCK_OPENING,/stock/opening-status?openingId=42"
    })
    void resolvesAllRegisteredTypesToTheCorrectPage(String contentType, String destination) throws Exception {
        CommonShortLinkVO row = new CommonShortLinkVO();
        row.setLinkScope("INTERNAL");
        row.setTenantId(11L);
        row.setContentType(contentType);
        row.setContentId(42L);
        when(dao.findByCode("AAAAAAAAAAAAAAAAAAAAAA")).thenReturn(row);

        assertThat(service.resolveInternalDetails(user(11L), "AAAAAAAAAAAAAAAAAAAAAA"))
                .containsEntry("destination", destination);
    }

    @Test
    void suppliesAuthorizedNoticePreviewWithoutOpeningTheNotice() throws Exception {
        CommonShortLinkVO row = new CommonShortLinkVO();
        row.setLinkScope("INTERNAL");
        row.setTenantId(11L);
        row.setContentType("NOTICE");
        row.setContentId(42L);
        LoginVO user = user(11L);
        when(dao.findByCode("AAAAAAAAAAAAAAAAAAAAAA")).thenReturn(row);
        when(access.noticePreview(user, 42L)).thenReturn(Collections.<String, Object>singletonMap("title", "공지"));

        assertThat(service.resolveInternalDetails(user, "AAAAAAAAAAAAAAAAAAAAAA"))
                .containsEntry("preview", Collections.<String, Object>singletonMap("title", "공지"));
    }

    @Test
    void workspacePostLinkResolvesWithPreview() throws Exception {
        CommonShortLinkVO row = new CommonShortLinkVO();
        row.setLinkScope("INTERNAL");
        row.setTenantId(11L);
        row.setContentType("WORKSPACE_POST");
        row.setContentId(42L);
        LoginVO user = user(11L);
        when(dao.findByCode("AAAAAAAAAAAAAAAAAAAAAA")).thenReturn(row);
        when(access.workspacePostPreview(user, 42L)).thenReturn(Collections.<String, Object>singletonMap("title", "글"));

        assertThat(service.resolveInternalDetails(user, "AAAAAAAAAAAAAAAAAAAAAA"))
                .containsEntry("preview", Collections.<String, Object>singletonMap("title", "글"));
    }

    @Test
    void classifiesOnlyCanonicalExistingLinks() {
        CommonShortLinkVO row = new CommonShortLinkVO();
        row.setLinkScope("EXTERNAL");
        when(dao.findByCode("AAAAAAAAAAAAAAAAAAAAAA")).thenReturn(row);

        assertThat(service.scopeOf("AAAAAAAAAAAAAAAAAAAAAA")).isEqualTo("EXTERNAL");
        assertThat(service.scopeOf("AAAAAAAAAAAAAAAAAAAAAB")).isNull();
    }

    private static LoginVO user(Long tenantId) {
        LoginVO user = new LoginVO();
        user.setId("user");
        user.setTenantId(tenantId);
        return user;
    }

    @Test
    void marksTheCodeWithTheTenantWhenIssuedInATenantDatabase() throws Exception {
        String random = "AAAAAAAAAAAAAAAAAAAAAA";
        when(generator.newShortToken()).thenReturn(random);
        when(dao.insertInternal("11~" + random, 11L, "SALES_ORDER", 42L, "user")).thenReturn(1);

        try (egovframework.let.system.tenants.routing.TenantDbContext.Scope scope =
                egovframework.let.system.tenants.routing.TenantDbContext.use("serp_t1111111111")) {
            assertThat(service.issueInternal(user(11L), "SALES_ORDER", 42L)).isEqualTo("11~" + random);
        }
    }
}
