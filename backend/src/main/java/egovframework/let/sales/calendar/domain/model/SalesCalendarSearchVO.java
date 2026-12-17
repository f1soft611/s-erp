package egovframework.let.sales.calendar.domain.model;

import java.io.Serializable;

import lombok.Getter;
import lombok.Setter;

/** 영업 종합캘린더 조회 조건. tenantId는 컨트롤러가 로그인 사용자에서 채운다(요청 값 무시). */
@Getter
@Setter
public class SalesCalendarSearchVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long tenantId;
    private String startDate;
    private String endDate;
    /** 쉼표 구분: PLAN, ORDER_DUE. 비어 있으면 둘 다. */
    private String include;
    /** 출하처 이름·코드 부분 일치(대소문자 무시). */
    private String keyword;
    private String customerKeyword;
    private String itemKeyword;
    private String orderNo;
    /** PLANNED | PARTIAL | DONE | LATE (PLAN 일정에만 적용, 서비스에서 처리) */
    private String shipmentStatus;
    /** NONE | PARTIAL | ALL (PLAN 일정에만 적용) */
    private String statementStatus;
    private String closingStatus;
}
