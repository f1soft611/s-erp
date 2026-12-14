package egovframework.let.pr.order.create.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import lombok.Getter;
import lombok.Setter;

/**
 * 배합계획·계량계획 미리보기 계산용 품목 정보(품목+품군 조인, 단독품목은 자기 자신을 품군으로 본다).
 *
 * @author S-ERP
 * @since 2026.12.11
 * @version 1.0
 */
@Getter
@Setter
public class ProductionMaterialPreviewRefVO implements Serializable {

    private static final long serialVersionUID = 1L;

    private Long materialId;
    private String materialCode;
    private String materialName;
    private String materialSpec;
    private String unit;
    private BigDecimal plateQty;
    private Long groupMaterialId;
    private String groupMaterialCode;
    private String groupMaterialName;
    private String groupUnit;
    private BigDecimal materialWeight;
}
