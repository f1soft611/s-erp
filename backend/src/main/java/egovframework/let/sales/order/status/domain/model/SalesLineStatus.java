package egovframework.let.sales.order.status.domain.model;

/**
 * 수주 라인 진행상태 값. 공통코드 그룹 SALES_LINE_STATUS의 항목 코드와 같은 문자열이다.
 */
public final class SalesLineStatus {
    public static final String WAITING = "대기";
    public static final String PLANNED = "출하계획";
    public static final String PARTIAL = "부분출하";
    public static final String SHIPPED = "출하완료";
    public static final String STATEMENT_ISSUED = "명세서발행";
    public static final String CLOSED = "매출마감";

    /** 수주 헤더 상태(기존 CHECK 값). 헤더는 이 두 값만 라인에서 유도한다. */
    public static final String HEADER_REGISTERED = "수주등록";
    public static final String HEADER_SHIPPED = "출하완료";

    private SalesLineStatus() {
    }
}
