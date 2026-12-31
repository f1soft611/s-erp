package egovframework.let.search.domain.model;

import static egovframework.let.search.domain.model.SearchDocType.*;

/**
 * 업무 문서의 상위 → 하위 연결 등록부.
 * <p>
 * 각 SQL 은 {@code tenant_id, from_id, to_id} 를 반환하고 조인마다 tenant_id 를 맞춘다. 삭제 문서는 서비스가 헤더
 * 조회로 거른다. 값은 하드코딩된 상수이므로 사용자 입력이 섞이지 않는다.
 * 새 연결은 상위 → 하위 방향으로만 추가한다(순환이 생기면 안 된다).
 */
public enum RelatedDocLink {
    // 수주는 견적번호(quot_no)로만 견적을 참조한다(FK 없음).
    QUOTATION_ORDER(SALES_QUOTATION, SALES_ORDER,
            "SELECT o.tenant_id, q.quotation_id AS from_id, o.sales_order_id AS to_id FROM tb_sales_order_hd o "
                    + "JOIN tb_sales_quotation_hd q ON q.tenant_id = o.tenant_id AND o.quot_no = q.quotation_no"),
    ORDER_PLAN(SALES_ORDER, SALES_DELIVERY_PLAN,
            detail("tb_sales_delivery_plan_dt", "sales_order_id", "sales_delivery_plan_id")),
    ORDER_DELIVERY(SALES_ORDER, SALES_DELIVERY,
            detail("tb_sales_delivery_dt", "sales_order_id", "sales_delivery_id") + " UNION "
                    + detail("tb_sales_delivery_hd", "sales_order_id", "sales_delivery_id")),
    PLAN_DELIVERY(SALES_DELIVERY_PLAN, SALES_DELIVERY,
            joined("tb_sales_delivery_plan_dt", "sales_delivery_plan_id", "tb_sales_delivery_dt",
                    "sales_delivery_id", "sales_delivery_plan_detail_id")),
    DELIVERY_STATEMENT(SALES_DELIVERY, SALES_STATEMENT,
            joined("tb_sales_delivery_dt", "sales_delivery_id", "tb_sales_statement_dt", "sales_statement_id",
                    "sales_delivery_detail_id") + " UNION "
                    + detail("tb_sales_statement_hd", "sales_delivery_id", "sales_statement_id")),
    ORDER_PACKAGE(SALES_ORDER, PRODUCTION_PACKAGE,
            detail("tb_production_package_dt", "sales_order_id", "production_package_id")),
    PACKAGE_BATCH(PRODUCTION_PACKAGE, PRODUCTION_BATCH,
            detail("tb_production_package_batch_link_dt", "production_package_id", "production_batch_id")),
    ORDER_REQUEST(SALES_ORDER, PURCHASE_REQUEST,
            detail("tb_purchase_request_dt", "sales_order_id", "purchase_request_id")),
    REQUEST_CONFIRM(PURCHASE_REQUEST, PURCHASE_CONFIRM,
            detail("tb_purchase_request_dt", "purchase_request_id", "purchase_confirm_id")),
    REQUEST_PURCHASE(PURCHASE_REQUEST, PURCHASE_ORDER,
            joined("tb_purchase_request_dt", "purchase_request_id", "tb_purchase_order_dt", "purchase_order_id",
                    "purchase_request_detail_id")),
    PURCHASE_ARRIVAL_LINK(PURCHASE_ORDER, PURCHASE_ARRIVAL,
            joined("tb_purchase_order_dt", "purchase_order_id", "tb_purchase_arrival_dt", "purchase_arrival_id",
                    "purchase_order_detail_id")),
    PURCHASE_RECEIPT_LINK(PURCHASE_ORDER, PURCHASE_RECEIPT,
            joined("tb_purchase_order_dt", "purchase_order_id", "tb_purchase_receipt_dt", "purchase_receipt_id",
                    "purchase_order_detail_id")),
    ARRIVAL_INSPECTION(PURCHASE_ARRIVAL, QUALITY_INSPECTION,
            joined("tb_purchase_arrival_dt", "purchase_arrival_id", "tb_quality_inspection_dt",
                    "quality_inspection_id", "purchase_arrival_detail_id")),
    ARRIVAL_RECEIPT(PURCHASE_ARRIVAL, PURCHASE_RECEIPT,
            joined("tb_purchase_arrival_dt", "purchase_arrival_id", "tb_purchase_receipt_dt",
                    "purchase_receipt_id", "purchase_arrival_detail_id")),
    INSPECTION_RECEIPT(QUALITY_INSPECTION, PURCHASE_RECEIPT,
            joined("tb_quality_inspection_dt", "quality_inspection_id", "tb_purchase_receipt_dt",
                    "purchase_receipt_id", "quality_inspection_detail_id")),
    OUTBOUND(PURCHASE_OUTBOUND_REQUEST, PURCHASE_OUTBOUND,
            joined("tb_purchase_outbound_request_dt", "purchase_outbound_request_id", "tb_purchase_outbound_dt",
                    "purchase_outbound_id", "purchase_outbound_request_detail_id"));

    private final SearchDocType from;
    private final SearchDocType to;
    private final String sql;

    RelatedDocLink(SearchDocType from, SearchDocType to, String sql) {
        this.from = from;
        this.to = to;
        this.sql = sql;
    }

    /** 한 테이블에 상위·하위 ID 가 함께 있는 연결. */
    private static String detail(String table, String fromColumn, String toColumn) {
        return "SELECT t.tenant_id, t." + fromColumn + " AS from_id, t." + toColumn + " AS to_id FROM " + table + " t";
    }

    /** 하위 상세가 상위 상세 ID(key)를 참조하는 연결. */
    private static String joined(String fromTable, String fromColumn, String toTable, String toColumn, String key) {
        return "SELECT f.tenant_id, f." + fromColumn + " AS from_id, t." + toColumn + " AS to_id FROM " + fromTable
                + " f JOIN " + toTable + " t ON t.tenant_id = f.tenant_id AND t." + key + " = f." + key;
    }

    public SearchDocType getFrom() {
        return from;
    }

    public SearchDocType getTo() {
        return to;
    }

    public String getSql() {
        return sql;
    }
}
