package egovframework.let.co.master.location.domain.model;

import java.io.Serializable;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/** 품목 지정 일괄 저장의 등록·수정 행. 사양서 3.5 */
@Schema(description = "품목 지정 저장 행")
@Getter
@Setter
public class LocationMaterialSaveRowVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "품목 지정 ID(수정 행만)", example = "5")
    private Long locationMaterialId;

    @Schema(description = "품목 ID(등록 행만)", example = "10")
    private Long materialId;

    @Schema(description = "기본 위치 여부(Y/N). 없으면 N", example = "Y")
    private String defaultAt;
}
