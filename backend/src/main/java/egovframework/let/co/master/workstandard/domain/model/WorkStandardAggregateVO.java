package egovframework.let.co.master.workstandard.domain.model;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkStandardAggregateVO {
    private WorkStandardHeaderVO header;
    @Schema(description = "리비전별 변경구분 공통코드 목록")
    private List<String> changeTypeCodes;
    private List<WorkStandardProcessVO> processRows;
    private List<WorkStandardFormulaVO> formulaRows;
    private List<WorkStandardSubMaterialVO> subMaterialRows;
    private List<WorkStandardSetProductVO> setProductRows;
    private WorkStandardGroupSourceVO groupSource;
}
