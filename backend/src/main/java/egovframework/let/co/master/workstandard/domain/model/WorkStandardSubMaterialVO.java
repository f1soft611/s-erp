package egovframework.let.co.master.workstandard.domain.model;

import java.math.BigDecimal;
import java.time.LocalDate;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkStandardSubMaterialVO extends WorkStandardDetailVO {
    private Long subMaterialDetailId;
    private Long materialId;
    private String materialCode;
    private String materialName;
    private String unit;
    private BigDecimal requiredQty;
    private String consumeProcess;
    private String bomType;
    private LocalDate validFrom;
    private LocalDate validTo;
}
