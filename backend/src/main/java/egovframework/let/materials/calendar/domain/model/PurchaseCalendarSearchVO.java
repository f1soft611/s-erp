package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;

import lombok.Getter;
import lombok.Setter;

/** 구매 종합캘린더 조회 조건. tenantId는 서비스가 로그인 사용자 값으로 항상 덮어쓴다(요청 값 무시). */
@Getter
@Setter
public class PurchaseCalendarSearchVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long tenantId;
    private String startDate;
    private String endDate;
    private String keyword;
    private String supplierKeyword;
    private String itemKeyword;
    private String orderNo;
    /** '' 전체, RECEIVED 입고완료, INSPECT_WAITING 검사대기, LATE 지연, CLOSING_PENDING 마감대기 */
    private String progressFilter;
}
