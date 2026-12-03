package egovframework.let.co.master.workstandard.domain.model;

import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkStandardAggregateVO {
    private WorkStandardHeaderVO header;
    private List<WorkStandardProcessVO> processRows;
    private List<WorkStandardFormulaVO> formulaRows;
    private List<WorkStandardSubMaterialVO> subMaterialRows;
    private List<WorkStandardSetProductVO> setProductRows;
    private WorkStandardGroupSourceVO groupSource;
}
