package egovframework.let.system.history.change.service;

/**
 * 업무 변경 이력을 남길 수 있는 문서 종류 등록부. 새 업무는 여기에 한 줄을 추가해야 기록할 수 있다.
 * <p>
 * 인자: 모듈 코드(module_cd), 화면 표시명, 문서별 이력 조회에 필요한 메뉴 READ 경로.
 * doc_type 에는 enum 이름이 저장된다.
 * @author S-ERP
 * @since 2026.12.01
 * @version 1.0
 */
public enum ChangeDoc {

    SALES_ORDER("SALES", "수주", "/sales/order/status"),
    SALES_QUOTATION("SALES", "견적", "/sales/quotation/quotation-status"),
    SALES_DELIVERY_PLAN("SALES", "출하계획", "/sales/delivery-plan/delivery-plan-status"),
    SALES_DELIVERY("SALES", "출하등록", "/sales/delivery/delivery-status"),
    SALES_STATEMENT("SALES", "거래명세서", "/sales/delivery/statement-status"),
    SALES_DESTINATION("SALES", "납품처", "/sales/master/destinations"),
    PURCHASE_REQUEST("MATERIALS", "구매요청", "/materials/request/request-status"),
    PURCHASE_CONFIRM("MATERIALS", "구매요청확정", "/materials/request/request-confirm"),
    PURCHASE_ORDER("MATERIALS", "발주", "/materials/order/order-status"),
    PURCHASE_ARRIVAL("MATERIALS", "가입고", "/materials/arrival/arrival-status"),
    PURCHASE_RECEIPT("MATERIALS", "입고", "/materials/receipt/receipt-status"),
    PURCHASE_OUTBOUND_REQUEST("MATERIALS", "출고의뢰", "/materials/outbound/outbound-request-status"),
    PURCHASE_OUTBOUND("MATERIALS", "출고", "/materials/outbound/outbound-request-status"),
    STOCK_OPENING("STOCK", "기초재고", "/stock/opening-status"),
    QUALITY_INSPECTION("QUALITY", "수입검사", "/quality/inspect/inspect-status"),
    MATERIAL("COMMON", "품목", "/co/master/materials"),
    WORK_STANDARD("COMMON", "작업표준서", "/co/work-standard/work-standard-recipe"),
    ITEM_PURCHASE_PRICE("COMMON", "매입단가", "/co/master/item-purchase-prices"),
    ITEM_SALES_PRICE("COMMON", "매출단가", "/co/master/item-sales-prices"),
    EMPLOYEE("HR", "사원", "/hr/info/employee-manage"),
    CUSTOMER("COMMON", "거래처", "/co/master/customers"),
    WAREHOUSE("COMMON", "창고", "/co/master/warehouse"),
    WAREHOUSE_LOCATION("COMMON", "Location", "/co/master/location"),
    DEPARTMENT("HR", "부서", "/hr/info/department-manage"),
    PRODUCTION_PACKAGE("PRODUCTION", "포장계획", "/pr/order/status"),
    PRODUCTION_BATCH("PRODUCTION", "배합계획", "/pr/order/status"),
    APPROVAL_DOCUMENT("GROUPWARE", "전자결재 문서", "/groupware/doc/write"),
    NOTICE("GROUPWARE", "공지사항", "/groupware/community/notice"),
    BOARD_ARCHIVE("GROUPWARE", "자료실", "/groupware/community/archive"),
    WORKSPACE_POST("GROUPWARE", "Works 글", "/groupware/community/workspace"),
    /** 업무 표 행. 표 권한을 확인하는 Works API 로만 조회하고 공통 이력 화면·API 에는 내보내지 않는다. */
    WORKS_ROW("GROUPWARE", "Works 업무 행", "/groupware/community/workspace");

    private final String moduleCd;
    private final String label;
    private final String readMenuPath;

    ChangeDoc(String moduleCd, String label, String readMenuPath) {
        this.moduleCd = moduleCd;
        this.label = label;
        this.readMenuPath = readMenuPath;
    }

    public String getModuleCd() {
        return moduleCd;
    }

    public String getLabel() {
        return label;
    }

    /** 문서별 이력 조회 API 가 확인하는 메뉴 READ 권한 경로 */
    public String getReadMenuPath() {
        return readMenuPath;
    }

    /** doc_type 문자열로 찾는다. 등록되지 않았거나 null 이면 null. */
    public static ChangeDoc fromName(String name) {
        if (name == null) {
            return null;
        }
        for (ChangeDoc doc : values()) {
            if (doc.name().equals(name)) {
                return doc;
            }
        }
        return null;
    }
}
