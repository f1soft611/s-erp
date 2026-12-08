package egovframework.let.co.master.location.domain.model;

import java.io.Serializable;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/** Location 일괄 저장의 등록·수정 행. 사양서 3.2 */
@Schema(description = "Location 저장 행")
@Getter
@Setter
public class LocationSaveRowVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "Location ID(수정 행만)", example = "1")
    private Long locationId;

    @Schema(description = "Location 코드. 등록 시 필수, 수정 시 기존 값과 같아야 한다", example = "A-01")
    private String locationCode;

    @Schema(description = "Location 이름", example = "A구역 1열")
    private String locationName;

    @Schema(description = "사용 여부(Y/N). 없으면 Y", example = "Y")
    private String useAt;

    @Schema(description = "정렬 순서. 없으면 0", example = "10")
    private Integer sortOrder;

    @Schema(description = "비고")
    private String remark;
}
