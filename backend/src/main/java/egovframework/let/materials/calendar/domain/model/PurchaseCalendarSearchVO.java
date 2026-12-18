package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/** 구매 종합캘린더 조회 조건. tenantId는 서비스가 로그인 사용자 값으로 항상 덮어쓴다(요청 값 무시). */
@Schema(description = "구매 종합캘린더 조회 조건 모델")
@Getter
@Setter
public class PurchaseCalendarSearchVO implements Serializable {
    private static final long serialVersionUID = 1L;

    @Schema(description = "테넌트 ID")
    private Long tenantId;

    @Schema(description = "조회 시작일(YYYY-MM-DD)")
    private String startDate;

    @Schema(description = "조회 종료일(YYYY-MM-DD)")
    private String endDate;

    @Schema(description = "통합 검색어(발주번호·구매처·품목명·발주담당자 부분일치)")
    private String keyword;

    @Schema(description = "구매처 검색어(이름 부분일치)")
    private String supplierKeyword;

    @Schema(description = "품목 검색어(코드·명 부분일치)")
    private String itemKeyword;

    @Schema(description = "발주번호")
    private String orderNo;

    @Schema(description = "진행상태 필터. 빈 문자열은 전체, RECEIVED 입고완료, INSPECT_WAITING 검사대기, LATE 지연, CLOSING_PENDING 마감대기")
    private String progressFilter;
}
