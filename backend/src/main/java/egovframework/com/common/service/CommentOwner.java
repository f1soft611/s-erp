package egovframework.com.common.service;

/**
 * 공통 댓글을 달 수 있는 업무 문서 등록부. 이름은 댓글의 ownerType 값이며 메뉴 READ 경로로 접근 권한을 확인한다.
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
    WORK_STANDARD("/co/work-standard/work-standard-recipe"),
    STOCK_OPENING("/materials/stock/opening-status");

    private final String menuPath;

    CommentOwner(String menuPath) {
        this.menuPath = menuPath;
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
