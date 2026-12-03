package egovframework.let.co.master.workstandard.domain.model;

import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkStandardGroupSourceVO {
    private Long workStandardId;
    private Long materialId;
    private String materialName;
    private Short revision;
    private Short latestRevision;
    private List<WorkStandardProcessVO> processRows;
    private List<WorkStandardFormulaVO> formulaRows;
}
