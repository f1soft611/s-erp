package egovframework.let.pr.order.create.domain.model;

import java.io.Serializable;

import lombok.Getter;
import lombok.Setter;

/** 품목마스터 참조용 최소 정보(존재 확인, 품군 조회). */
@Getter
@Setter
public class ProductionMaterialRefVO implements Serializable {

    private static final long serialVersionUID = 1L;

    private Long materialId;
    private String materialTypeCode;
    private String useAt;
    private String deleteStatus;
    private Long parentMaterialId;
}
