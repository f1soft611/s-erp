package egovframework.let.co.master.location.domain.model;

import java.io.Serializable;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/** 품목+창고의 기본 위치(사용 중인 Location만). 사양서 3.6 */
@Schema(description = "품목+창고 기본 위치")
@Getter
@Setter
public class LocationDefaultVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "창고 ID", example = "3")
    private Long warehouseId;

    @Schema(description = "품목 ID", example = "10")
    private Long materialId;

    @Schema(description = "기본 위치 코드", example = "A-01")
    private String locationCode;

    @Schema(description = "기본 위치 이름", example = "A구역 1열")
    private String locationName;
}
