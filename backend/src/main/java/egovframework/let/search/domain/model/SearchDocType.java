package egovframework.let.search.domain.model;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import egovframework.let.system.history.change.service.ChangeDoc;

/**
 * 통합검색 문서 탭이 조회하는 업무 문서 종류 등록부(전자결재·공지 제외).
 * <p>
 * 새 업무 문서는 상수 한 줄을 추가한다. 모든 SQL 조각은 헤더 테이블 별칭을 {@code h} 로 가정한다.
 * 식별자 값은 하드코딩된 상수이므로 사용자 입력이 섞이지 않는다.
 * 업무 문서는 메뉴 READ 가 있으면 작성자와 관계없이 검색한다. 작성자 컬럼은 내 게시글만 찾는 자료실 조건에 쓴다.
 * 삭제는 대부분 use_at='N' 소프트 삭제이며, 자료실은 is_deleted, 작업표준서·협업글은 물리 삭제다.
 * 정렬 기준 시각은 모든 테이블이 가진 created_at / updated_at 을 쓴다.
 * @author S-ERP
 * @since 2026.12.16
 */
public enum SearchDocType {

    SALES_ORDER(ChangeDoc.SALES_ORDER, "tb_sales_order_hd", "sales_order_id", "order_no", "created_by",
            customerInfo("customer_id"), true, "h.use_at = 'Y'"),
    SALES_QUOTATION(ChangeDoc.SALES_QUOTATION, "tb_sales_quotation_hd", "quotation_id", "quotation_no", "created_by",
            customerInfo("customer_id"), true, "h.use_at = 'Y'"),
    // 납품계획 헤더에는 거래처·비고 컬럼이 없다.
    SALES_DELIVERY_PLAN(ChangeDoc.SALES_DELIVERY_PLAN, "tb_sales_delivery_plan_hd", "sales_delivery_plan_id", "plan_no",
            "created_by", null, false, "h.use_at = 'Y'"),
    SALES_DELIVERY(ChangeDoc.SALES_DELIVERY, "tb_sales_delivery_hd", "sales_delivery_id", "delivery_no", "created_by",
            customerInfo("customer_id"), true, "h.use_at = 'Y'"),
    // 거래명세서는 customer_id 가 없고 customer_name 스냅샷을 가진다.
    SALES_STATEMENT(ChangeDoc.SALES_STATEMENT, "tb_sales_statement_hd", "sales_statement_id", "statement_no",
            "created_by", "h.customer_name", true, "h.use_at = 'Y'"),
    PURCHASE_REQUEST(ChangeDoc.PURCHASE_REQUEST, "tb_purchase_request_hd", "purchase_request_id", "request_no",
            "created_by", null, true, "h.use_at = 'Y'"),
    PURCHASE_CONFIRM(ChangeDoc.PURCHASE_CONFIRM, "tb_purchase_confirm_hd", "purchase_confirm_id", "confirm_no",
            "created_by", null, true, "h.use_at = 'Y'"),
    // 발주는 거래처명 스냅샷(vendor_name)을 가진다.
    PURCHASE_ORDER(ChangeDoc.PURCHASE_ORDER, "tb_purchase_order_hd", "purchase_order_id", "order_no", "created_by",
            "h.vendor_name", true, "h.use_at = 'Y'"),
    // supplier_id 는 tb_customer_info.customer_id 를 가리킨다(FK 확인).
    PURCHASE_ARRIVAL(ChangeDoc.PURCHASE_ARRIVAL, "tb_purchase_arrival_hd", "purchase_arrival_id", "arrival_no",
            "created_by", customerInfo("supplier_id"), true, "h.use_at = 'Y'"),
    PURCHASE_RECEIPT(ChangeDoc.PURCHASE_RECEIPT, "tb_purchase_receipt_hd", "purchase_receipt_id", "receipt_no",
            "created_by", customerInfo("supplier_id"), true, "h.use_at = 'Y'"),
    PURCHASE_OUTBOUND_REQUEST(ChangeDoc.PURCHASE_OUTBOUND_REQUEST, "tb_purchase_outbound_request_hd",
            "purchase_outbound_request_id", "request_no", "created_by", null, true, "h.use_at = 'Y'"),
    PURCHASE_OUTBOUND(ChangeDoc.PURCHASE_OUTBOUND, "tb_purchase_outbound_hd", "purchase_outbound_id", "outbound_no",
            "created_by", null, true, "h.use_at = 'Y'"),
    QUALITY_INSPECTION(ChangeDoc.QUALITY_INSPECTION, "tb_quality_inspection_hd", "quality_inspection_id",
            "inspection_no", "created_by", null, true, "h.use_at = 'Y'"),
    STOCK_OPENING(ChangeDoc.STOCK_OPENING, "tb_stock_opening_hd", "stock_opening_id", "opening_no", "created_by",
            null, true, "h.use_at = 'Y'"),
    // 작업표준서는 비고 컬럼이 없고 물리 삭제다.
    WORK_STANDARD(ChangeDoc.WORK_STANDARD, "tb_co_work_standard_hd", "work_standard_id", "work_standard_no",
            "created_by", null, false, null),
    // 자료실은 공지와 같은 테이블이며 board_type_code 로 구분한다. 작성자는 writer_id.
    BOARD_ARCHIVE(ChangeDoc.BOARD_ARCHIVE, "tb_board_post", "post_id", "doc_no", "writer_id", null, false,
            "h.is_deleted = 'N' AND h.board_type_code = 'ARCHIVE'"),
    // 협업글은 작성자 writer_id, 비고 없음, 삭제는 숨김.
    WORKSPACE_POST(ChangeDoc.WORKSPACE_POST, "tb_groupware_workspace_post", "post_id", "doc_no", "writer_id", null,
            false, "h.deleted_yn = 'N'"),
    // 생산 두 테이블은 이름이 dt 지만 문서 헤더 역할이다.
    PRODUCTION_PACKAGE(ChangeDoc.PRODUCTION_PACKAGE, "tb_production_package_dt", "production_package_id",
            "package_no", "created_by", customerInfo("customer_id"), true, "h.use_at = 'Y'"),
    PRODUCTION_BATCH(ChangeDoc.PRODUCTION_BATCH, "tb_production_batch_dt", "production_batch_id", "batch_no",
            "created_by", null, true, "h.use_at = 'Y'");

    private final ChangeDoc changeDoc;
    private final String table;
    private final String idColumn;
    private final String numberColumn;
    private final String authorColumn;
    private final String partnerNameSql;
    private final boolean remark;
    private final String activeCondition;

    SearchDocType(ChangeDoc changeDoc, String table, String idColumn, String numberColumn, String authorColumn,
            String partnerNameSql, boolean remark, String activeCondition) {
        this.changeDoc = changeDoc;
        this.table = table;
        this.idColumn = idColumn;
        this.numberColumn = numberColumn;
        this.authorColumn = authorColumn;
        this.partnerNameSql = partnerNameSql;
        this.remark = remark;
        this.activeCondition = activeCondition;
    }

    private static String customerInfo(String fkColumn) {
        return "(SELECT c.customer_name FROM tb_customer_info c WHERE c.tenant_id = h.tenant_id AND c.customer_id = h."
                + fkColumn + ")";
    }

    public ChangeDoc getChangeDoc() {
        return changeDoc;
    }

    /** 댓글(tb_common_comment)·첨부의 owner_type. 자료실·협업글만 enum 이름과 다르다. */
    public String getCommentOwnerType() {
        if (this == BOARD_ARCHIVE) {
            return "ARCHIVE";
        }
        return this == WORKSPACE_POST ? "WORKSPACE" : name();
    }

    /** 구분 배지에 쓰는 표시명(ChangeDoc 표시명). */
    public String getLabel() {
        return changeDoc.getLabel();
    }

    /** 목록 조회에 필요한 메뉴 READ 경로(ChangeDoc 과 같다). */
    public String getReadMenuPath() {
        return changeDoc.getReadMenuPath();
    }

    public String getTable() {
        return table;
    }

    public String getNumberColumn() {
        return numberColumn;
    }

    public String getIdColumn() {
        return idColumn;
    }

    /** 작성자 컬럼. */
    public String getAuthorColumn() {
        return authorColumn;
    }

    /** 거래처명 SQL 표현식(헤더 별칭 h 기준). 거래처가 없는 종류는 null. */
    public String getPartnerNameSql() {
        return partnerNameSql;
    }

    /** 헤더에 remark 컬럼이 있는지. */
    public boolean hasRemark() {
        return remark;
    }

    /** 삭제되지 않은 행 조건(헤더 별칭 h 기준). 삭제 개념이 물리 삭제뿐이면 null. */
    public String getActiveCondition() {
        return activeCondition;
    }

    /** 문서번호 대신 결과 제목으로 쓰고 검색어와도 비교하는 제목 표현식. 제목이 없는 종류는 null. */
    public String getTitleSql() {
        return this == WORKSPACE_POST || this == BOARD_ARCHIVE ? "h.title" : null;
    }

    /** 검색어와 비교하는 본문 평문 표현식. 본문을 검색하지 않는 종류는 null. */
    public String getBodySql() {
        if (this != WORKSPACE_POST) {
            return null;
        }
        // 문단·줄바꿈 태그는 공백으로, 나머지는 지운 뒤 기본 엔티티를 되돌린다(&amp; 는 마지막). 댓글 검색과 같다.
        return "replace(replace(replace(replace(replace(regexp_replace(regexp_replace(h.contents_html, "
                + "'</?(p|div|br|li|ul|ol|h[1-6]|tr|td|th|table|blockquote|pre)(\\s[^>]*)?/?>', ' ', 'gi'), "
                + "'<[^>]*>', '', 'g'), '&nbsp;', ' '), '&lt;', '<'), '&gt;', '>'), '&quot;', '\"'), '&amp;', '&')";
    }

    /** 설명에만 보여 주는 소속 이름(협업방). 검색어 비교에는 쓰지 않는다. */
    public String getContextSql() {
        return this != WORKSPACE_POST ? null
                : "(SELECT r.room_nm FROM tb_groupware_workspace_room r WHERE r.tenant_id = h.tenant_id "
                        + "AND r.room_id = h.room_id)";
    }

    /** 상세를 열 때 필요한 상위 문서 ID. 출고 상세는 출고의뢰 화면에서 연다. */
    public String getParentIdSql() {
        return this != PURCHASE_OUTBOUND ? null
                : "(SELECT rd.purchase_outbound_request_id FROM tb_purchase_outbound_dt od "
                        + "JOIN tb_purchase_outbound_request_dt rd ON rd.tenant_id = od.tenant_id "
                        + "AND rd.purchase_outbound_request_detail_id = od.purchase_outbound_request_detail_id "
                        + "WHERE od.tenant_id = h.tenant_id AND od.purchase_outbound_id = h.purchase_outbound_id "
                        + "ORDER BY od.line_no LIMIT 1)";
    }

    /** 상세를 열 때 조회해야 하는 날짜(생산일). 날짜가 필요 없는 종류는 null. */
    public String getOpenDateSql() {
        return this == PRODUCTION_PACKAGE || this == PRODUCTION_BATCH ? "to_char(h.production_dt, 'YYYY-MM-DD')" : null;
    }

    /** 결재를 제외한 업무 문서 종류를 선언 순서대로 반환한다. */
    public static List<SearchDocType> businessTypes() {
        List<SearchDocType> list = new ArrayList<SearchDocType>();
        Collections.addAll(list, values());
        return Collections.unmodifiableList(list);
    }

    /** ChangeDoc 이름으로 찾는다. 등록되지 않았거나 null 이면 null. */
    public static SearchDocType fromChangeDoc(String name) {
        if (name == null) {
            return null;
        }
        for (SearchDocType type : values()) {
            if (type.changeDoc.name().equals(name)) {
                return type;
            }
        }
        return null;
    }
}
