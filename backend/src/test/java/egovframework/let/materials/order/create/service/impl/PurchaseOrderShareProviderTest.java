package egovframework.let.materials.order.create.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.service.ShareDocumentProvider.SharedDocument;
import egovframework.let.materials.order.create.domain.model.PurchaseOrderPrintDetailVO;
import egovframework.let.materials.order.create.domain.model.PurchaseOrderPrintVO;
import egovframework.let.materials.order.create.service.PurchaseOrderService;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;
import egovframework.let.system.menus.domain.model.MenuTreeNodeVO;
import egovframework.let.system.menus.domain.model.MyMenuResponseVO;
import egovframework.let.system.menus.service.SystemMenuService;

class PurchaseOrderShareProviderTest {
    @Mock private PurchaseOrderService orders;
    @Mock private SystemMenuService menus;
    private PurchaseOrderShareProvider provider;
    private LoginVO user;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        provider = new PurchaseOrderShareProvider(orders, menus);
        user = new LoginVO();
        user.setTenantId(9L);
        user.setId("user-1");
        user.setRoleCode("TENANT_USER");
    }

    private MyMenuResponseVO tree(String modulePath, String menuPath, boolean read) {
        MenuTreeNodeVO module = new MenuTreeNodeVO();
        module.setPath(modulePath);
        MenuTreeNodeVO menu = new MenuTreeNodeVO();
        menu.setPath(menuPath);
        menu.setPermissions(new MenuPermissionVO(read, false, false, false));
        module.setChildren(Collections.singletonList(menu));
        MyMenuResponseVO tree = new MyMenuResponseVO();
        tree.setMenus(Collections.singletonList(module));
        return tree;
    }

    private PurchaseOrderPrintVO print() {
        PurchaseOrderPrintDetailVO row = new PurchaseOrderPrintDetailVO();
        row.setLineNo(1);
        row.setMaterialCode("000036");
        row.setMaterialName("샘플 품목 033");
        row.setMaterialSpec("규격 033");
        row.setUnit("KG");
        row.setOrderQty(new BigDecimal("12.500000"));
        row.setUnitPrice(new BigDecimal("1200.123456"));
        row.setDeliveryDt(LocalDate.of(2026, 12, 5));
        row.setSupplyAmt(new BigDecimal("15001.543200"));
        row.setVatAmt(new BigDecimal("1500.154320"));
        row.setTotalAmt(new BigDecimal("16501.697520"));
        row.setRemark("내부 메모");
        List<PurchaseOrderPrintDetailVO> details = new ArrayList<PurchaseOrderPrintDetailVO>();
        details.add(row);

        PurchaseOrderPrintVO print = new PurchaseOrderPrintVO();
        print.setPurchaseOrderId(100L);
        print.setOrderNo("PO-20261201-0001");
        print.setOrderDt(LocalDate.of(2026, 12, 1));
        print.setCurrencyCode("KRW");
        print.setTaxType("TAXABLE");
        print.setVatIncludedAt("N");
        print.setSupplyAmt(new BigDecimal("15001.543200"));
        print.setVatAmt(new BigDecimal("1500.154320"));
        print.setTotalAmt(new BigDecimal("16501.697520"));
        print.setRemark("납기 엄수");
        print.setPrintAt("Y");
        print.setUseAt("Y");
        print.setCompanyName("(주)에프원");
        print.setCompanyBusinessNo("123-45-67890");
        print.setCompanyTelephoneNo("02-111-2222");
        print.setVendorName("세상종합상사");
        print.setVendorBusinessNo("999-99-99999");
        print.setVendorTelephoneNo("031-333-4444");
        print.setVendorEmailAddress("vendor@example.com");
        print.setVendorCharge("김구매");
        print.setOrdererName("관리자");
        print.setOrdererMobileNo("010-1111-2222");
        print.setDetails(details);
        return print;
    }

    @Test
    void declaresThePurchaseOrderDocType() {
        assertThat(provider.docType()).isEqualTo("PURCHASE_ORDER");
    }

    @Test
    void deniesUsersWithoutReadPermissionOnEitherOrderMenu() throws Exception {
        when(menus.getMyMenuTree(9L, "user-1", null, "TENANT_USER"))
                .thenReturn(tree("/materials", "/materials/order/order-status", false));

        assertThatThrownBy(() -> provider.load(user, 100L, null)).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(orders);
    }

    @Test
    void deniesReadPermissionOnOtherModulesOrOtherMenus() throws Exception {
        when(menus.getMyMenuTree(9L, "user-1", null, "TENANT_USER"))
                .thenReturn(tree("/sales", "/sales/order/order-status", true));
        assertThatThrownBy(() -> provider.load(user, 100L, null)).isInstanceOf(AccessDeniedException.class);

        when(menus.getMyMenuTree(9L, "user-1", null, "TENANT_USER"))
                .thenReturn(tree("/materials", "/materials/request/request-status", true));
        assertThatThrownBy(() -> provider.load(user, 100L, null)).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(orders);
    }

    @Test
    void deniesMissingAuthentication() {
        assertThatThrownBy(() -> provider.load(null, 100L, null)).isInstanceOf(AccessDeniedException.class);
        LoginVO anonymous = new LoginVO();
        assertThatThrownBy(() -> provider.load(anonymous, 100L, null)).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(menus, orders);
    }

    @Test
    void allowsReadPermissionOnTheCreateMenuToo() throws Exception {
        when(menus.getMyMenuTree(9L, "user-1", null, "TENANT_USER"))
                .thenReturn(tree("/materials", "/materials/order/order-create", true));
        when(orders.getPrintData(9L, 100L)).thenReturn(print());

        assertThat(provider.load(user, 100L, null).getTitle()).isEqualTo("발주서 PO-20261201-0001");
    }

    @Test
    @SuppressWarnings("unchecked")
    void buildsTheSnapshotFromServerDataWithOnlyPrintedFieldsAndExactStrings() throws Exception {
        when(menus.getMyMenuTree(9L, "user-1", null, "TENANT_USER"))
                .thenReturn(tree("/materials", "/materials/order/order-status", true));
        when(orders.getPrintData(9L, 100L)).thenReturn(print());

        SharedDocument document = provider.load(user, 100L, null);
        Map<String, Object> payload = (Map<String, Object>) document.getPayload();
        Map<String, Object> item = (Map<String, Object>) payload.get("item");

        assertThat(payload).containsOnlyKeys("item");
        assertThat(item).containsEntry("orderNo", "PO-20261201-0001").containsEntry("orderDt", "2026-12-01")
                .containsEntry("totalAmt", "16501.697520").containsEntry("vendorName", "세상종합상사")
                .containsEntry("vendorCharge", "김구매").containsEntry("ordererMobileNo", "010-1111-2222")
                .containsEntry("companyName", "(주)에프원").containsEntry("purchaseOrderId", 100L)
                .doesNotContainKeys("vendorEmailAddress", "vendorBusinessNo", "printAt", "useAt", "currencyCode",
                        "companyTelephoneNo");
        List<Map<String, Object>> details = (List<Map<String, Object>>) item.get("details");
        assertThat(details).hasSize(1);
        assertThat(details.get(0)).containsEntry("materialCode", "000036").containsEntry("orderQty", "12.500000")
                .containsEntry("unitPrice", "1200.123456").containsEntry("deliveryDt", "2026-12-05")
                .containsEntry("lineNo", 1).doesNotContainKeys("remark", "totalAmt");
    }

    @Test
    @SuppressWarnings("unchecked")
    void ignoresClientOptionsEntirely() throws Exception {
        when(menus.getMyMenuTree(9L, "user-1", null, "TENANT_USER"))
                .thenReturn(tree("/materials", "/materials/order/order-status", true));
        when(orders.getPrintData(9L, 100L)).thenReturn(print());
        com.fasterxml.jackson.databind.JsonNode options = new com.fasterxml.jackson.databind.ObjectMapper()
                .readTree("{\"item\":{\"orderNo\":\"HACKED\"},\"rules\":{\"x\":1}}");

        Map<String, Object> payload = (Map<String, Object>) provider.load(user, 100L, options).getPayload();

        assertThat(payload).containsOnlyKeys("item");
        assertThat((Map<String, Object>) payload.get("item")).containsEntry("orderNo", "PO-20261201-0001");
    }

    @Test
    void passesThroughMissingAndCanceledOrderFailures() throws Exception {
        when(menus.getMyMenuTree(9L, "user-1", null, "TENANT_USER"))
                .thenReturn(tree("/materials", "/materials/order/order-status", true));
        when(orders.getPrintData(9L, 404L)).thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND));
        when(orders.getPrintData(9L, 409L)).thenThrow(new ResponseStatusException(HttpStatus.CONFLICT, "취소된 발주는 출력할 수 없습니다."));

        assertThatThrownBy(() -> provider.load(user, 404L, null)).isInstanceOf(ResponseStatusException.class)
                .extracting(e -> ((ResponseStatusException) e).getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThatThrownBy(() -> provider.load(user, 409L, null)).isInstanceOf(ResponseStatusException.class)
                .extracting(e -> ((ResponseStatusException) e).getStatus()).isEqualTo(HttpStatus.CONFLICT);
    }
}
