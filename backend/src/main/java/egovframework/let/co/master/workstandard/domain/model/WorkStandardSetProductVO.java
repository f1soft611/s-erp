package egovframework.let.co.master.workstandard.domain.model;

import java.math.BigDecimal;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkStandardSetProductVO extends WorkStandardDetailVO {
    private Long setProductDetailId;
    private Long materialId;
    private String materialCode;
    private String materialName;
    private String unit;
    private BigDecimal qty;
    private String consumeProcess;
    private String bomType;
    private String remark;
}
