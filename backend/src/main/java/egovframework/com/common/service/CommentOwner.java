package egovframework.com.common.service;

/**
 * 댓글·공유 링크를 지원하는 업무 문서 등록부. 이름은 댓글의 ownerType 값이자 공유 링크의 contentType 값이며
 * 메뉴 READ 경로로 접근 권한을 확인한다.
 * @author S-ERP
 * @since 2026.12.02
 * @version 1.0
 */
public enum CommentOwner {
    SALES_QUOTATION("/sales/quotation/quotation-status"),
    SALES_ORDER("/sales/order/status"),
    SALES_DELIVERY_PLAN("/sales/delivery-plan/delivery-plan-status"),
    SALES_DELIVERY("/sales/delivery/delivery-status"),
    SALES_STATEMENT("/sales/delivery/statement-status"),
    SALES_DESTINATION("/sales/master/destinations"),
    PURCHASE_REQUEST("/materials/request/request-status"),
    PURCHASE_ORDER("/materials/order/order-status"),
    PURCHASE_ARRIVAL("/materials/arrival/arrival-status"),
    PURCHASE_RECEIPT("/materials/receipt/receipt-status"),
    PURCHASE_OUTBOUND_REQUEST("/materials/outbound/outbound-request-status"),
    PURCHASE_OUTBOUND("/materials/outbound/outbound-request-status"),
    QUALITY_INSPECTION("/quality/inspect/inspect-status"),
    WORK_STANDARD("/co/work-standard/work-standard-recipe"),
    STOCK_OPENING("/stock/opening-status"),
    PRODUCTION_PACKAGE("/pr/order/status"),
    PRODUCTION_BATCH("/pr/order/status");

    private final String menuPath;

    CommentOwner(String menuPath) {
        this.menuPath = menuPath;
    }

    /** 알림 문구에 쓰는 업무 이름. */
    public String getAreaName() {
        String prefix = name().substring(0, name().indexOf('_'));
        switch (prefix) {
            case "SALES": return "영업";
            case "PURCHASE": return "구매자재";
            case "QUALITY": return "품질";
            case "PRODUCTION": return "생산";
            case "STOCK": return "재고";
            default: return "기준정보";
        }
    }

    public String getMenuPath() {
        return menuPath;
    }

    /** 대소문자를 무시하고 앞뒤 공백을 제거해 찾는다. 없으면 null. */
    public static CommentOwner fromName(String name) {
        if (name == null) {
            return null;
        }
        String normalized = name.trim();
        for (CommentOwner owner : values()) {
            if (owner.name().equalsIgnoreCase(normalized)) {
                return owner;
            }
        }
        return null;
    }
}
