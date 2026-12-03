package egovframework.let.co.master.workstandard.domain.model;

import java.math.BigDecimal;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkStandardFormulaVO extends WorkStandardDetailVO {
    private Long formulaDetailId;
    private String inputOrder;
    private Long materialId;
    private String materialCode;
    private String materialName;
    private String materialSpec;
    private String unit;
    private BigDecimal contentPercent;
    private String consumeProcess;
    private String bomType;
    private Boolean materialDissolving;
    private java.time.LocalDate validFrom;
    private java.time.LocalDate validTo;
}
