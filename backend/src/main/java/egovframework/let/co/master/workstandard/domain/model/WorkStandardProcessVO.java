package egovframework.let.co.master.workstandard.domain.model;

import java.math.BigDecimal;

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
    private String inputMaterials;
    private String description;
    private Boolean important;
    private String place;
    private String equipment;
    private String container;
    private String method;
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
    private String itemName;
    private String box;
    private BigDecimal qty;
    private BigDecimal area;
    private BigDecimal workMinutes;
    private String remark;
}
