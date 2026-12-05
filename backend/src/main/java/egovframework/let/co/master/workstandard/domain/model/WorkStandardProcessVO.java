package egovframework.let.co.master.workstandard.domain.model;

import java.math.BigDecimal;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkStandardProcessVO extends WorkStandardDetailVO {
    private Long processDetailId;
    private Long processMapId;
    private Long processId;
    private String processName;
    private Long groupId;
    private String groupName;
    @Schema(description = "파생 표시값: 연결된 배합비 행의 투입순서(중복 제거, 연결 순서)를 \" > \"로 연결")
    private String inputMaterials;
    @Schema(description = "연결된 배합비 행 ID(연결 순서)")
    private List<Long> inputFormulaDetailIds;
    private String description;
    private Boolean important;
    private BigDecimal tempFrom;
    private BigDecimal tempTo;
    private BigDecimal tempTol;
    private BigDecimal durationFrom;
    private BigDecimal durationTo;
    private BigDecimal durationTol;
    private BigDecimal rpmFrom;
    private BigDecimal rpmTo;
    private BigDecimal rpmTol;
    private String filterTool;
    private BigDecimal filterValue;
    private String filterUnit;
    private String remark;
}
