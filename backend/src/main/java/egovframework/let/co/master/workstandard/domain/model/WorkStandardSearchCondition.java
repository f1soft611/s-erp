package egovframework.let.co.master.workstandard.domain.model;

import java.time.LocalDate;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkStandardSearchCondition {
    private Long tenantId;
    private String keyword;
    /** 배합비에 등록된 원료 품목명 부분 일치 */
    private String ingredientName;
    private String changeType;
    private String itemKind;
    private LocalDate periodFrom;
    private LocalDate periodTo;
    private Boolean latestOnly;
}
