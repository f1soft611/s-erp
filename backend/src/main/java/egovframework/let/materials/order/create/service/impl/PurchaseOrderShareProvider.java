package egovframework.let.materials.order.create.service.impl;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import com.fasterxml.jackson.databind.JsonNode;

import egovframework.com.cmm.LoginVO;
import egovframework.com.common.service.CommonShareService;
import egovframework.com.common.service.ShareDocumentProvider;
import egovframework.let.materials.order.create.domain.model.PurchaseOrderPrintDetailVO;
import egovframework.let.materials.order.create.domain.model.PurchaseOrderPrintVO;
import egovframework.let.materials.order.create.service.PurchaseOrderService;
import egovframework.let.system.menus.domain.model.MenuPermissionVO;
import egovframework.let.system.menus.domain.model.MenuTreeNodeVO;
import egovframework.let.system.menus.domain.model.MyMenuResponseVO;
import egovframework.let.system.menus.service.SystemMenuService;

/**
 * 발주서 공유 스냅샷 공급자. 발주서 출력 데이터를 서버에서 다시 읽어 만들고(클라이언트 내용은 쓰지 않음),
 * 발주 등록·현황 메뉴의 조회 권한이 있는 사용자만 허용한다.
 * 받는 사람에게 필요한 출력 필드만 담으며 구매처 이메일·출력 여부·사용 여부·행 비고는 담지 않는다.
 */
@Component
public class PurchaseOrderShareProvider implements ShareDocumentProvider {

    public static final String DOC_TYPE = CommonShareService.DOC_TYPE_PURCHASE_ORDER;

    private final PurchaseOrderService orders;
    private final SystemMenuService menus;

    public PurchaseOrderShareProvider(PurchaseOrderService orders, SystemMenuService menus) {
        this.orders = orders;
        this.menus = menus;
    }

    @Override
    public String docType() {
        return DOC_TYPE;
    }

    @Override
    public SharedDocument load(LoginVO user, Long docRefId, JsonNode options) throws Exception {
        requireReadPermission(user);
        PurchaseOrderPrintVO source = orders.getPrintData(user.getTenantId(), docRefId);
        Map<String, Object> payload = new LinkedHashMap<String, Object>();
        payload.put("item", item(source));
        return new SharedDocument("발주서 " + source.getOrderNo(), payload);
    }

    private Map<String, Object> item(PurchaseOrderPrintVO source) {
        Map<String, Object> item = new LinkedHashMap<String, Object>();
        item.put("purchaseOrderId", source.getPurchaseOrderId());
        item.put("orderNo", source.getOrderNo());
        item.put("orderDt", exact(source.getOrderDt()));
        item.put("taxType", source.getTaxType());
        item.put("vatIncludedAt", source.getVatIncludedAt());
        item.put("supplyAmt", exact(source.getSupplyAmt()));
        item.put("vatAmt", exact(source.getVatAmt()));
        item.put("totalAmt", exact(source.getTotalAmt()));
        item.put("remark", source.getRemark());
        item.put("companyName", source.getCompanyName());
        item.put("companyBusinessNo", source.getCompanyBusinessNo());
        item.put("companyPresidentName", source.getCompanyPresidentName());
        item.put("companyPostCode", source.getCompanyPostCode());
        item.put("companyAddress", source.getCompanyAddress());
        item.put("companyStampImage", source.getCompanyStampImage());
        item.put("companyLogoImage", source.getCompanyLogoImage());
        item.put("vendorName", source.getVendorName());
        item.put("vendorTelephoneNo", source.getVendorTelephoneNo());
        item.put("vendorFacsimileNo", source.getVendorFacsimileNo());
        item.put("vendorCharge", source.getVendorCharge());
        item.put("ordererName", source.getOrdererName());
        item.put("ordererMobileNo", source.getOrdererMobileNo());
        List<Map<String, Object>> details = new ArrayList<Map<String, Object>>();
        if (source.getDetails() != null) {
            for (PurchaseOrderPrintDetailVO row : source.getDetails()) {
                details.add(detail(row));
            }
        }
        item.put("details", details);
        return item;
    }

    private Map<String, Object> detail(PurchaseOrderPrintDetailVO row) {
        Map<String, Object> detail = new LinkedHashMap<String, Object>();
        detail.put("lineNo", row.getLineNo());
        detail.put("materialCode", row.getMaterialCode());
        detail.put("materialName", row.getMaterialName());
        detail.put("materialSpec", row.getMaterialSpec());
        detail.put("unit", row.getUnit());
        detail.put("orderQty", exact(row.getOrderQty()));
        detail.put("unitPrice", exact(row.getUnitPrice()));
        detail.put("deliveryDt", exact(row.getDeliveryDt()));
        detail.put("supplyAmt", exact(row.getSupplyAmt()));
        detail.put("vatAmt", exact(row.getVatAmt()));
        return detail;
    }

    /** 소수 정밀도를 잃지 않도록 BigDecimal은 문자열로, 날짜는 ISO 문자열로 담는다. */
    private Object exact(Object value) {
        if (value instanceof BigDecimal) {
            return ((BigDecimal) value).toPlainString();
        }
        if (value instanceof LocalDate) {
            return value.toString();
        }
        return value;
    }

    private void requireReadPermission(LoginVO user) throws Exception {
        if (user == null || user.getTenantId() == null || !StringUtils.hasText(user.getId())) {
            throw new AccessDeniedException("인증 정보가 없습니다.");
        }
        MyMenuResponseVO tree = menus.getMyMenuTree(user.getTenantId(), user.getId(), user.getRoleId(), user.getRoleCode());
        if (!canRead(tree, "order-create") && !canRead(tree, "order-status")) {
            throw new AccessDeniedException("발주서를 공유할 권한이 없습니다.");
        }
    }

    private boolean canRead(MyMenuResponseVO tree, String key) {
        if (tree == null || tree.getMenus() == null) {
            return false;
        }
        for (MenuTreeNodeVO module : tree.getMenus()) {
            if ("/materials".equals(trimSlash(module.getPath())) && readable(module.getChildren(), key)) {
                return true;
            }
        }
        return false;
    }

    private boolean readable(List<MenuTreeNodeVO> nodes, String key) {
        if (nodes == null) {
            return false;
        }
        for (MenuTreeNodeVO node : nodes) {
            MenuPermissionVO permission = node.getPermissions();
            if (trimSlash(node.getPath()).endsWith("/" + key) && permission != null && permission.isRead()) {
                return true;
            }
            if (readable(node.getChildren(), key)) {
                return true;
            }
        }
        return false;
    }

    private String trimSlash(String path) {
        if (path == null) {
            return "";
        }
        return path.endsWith("/") ? path.substring(0, path.length() - 1) : path;
    }
}
