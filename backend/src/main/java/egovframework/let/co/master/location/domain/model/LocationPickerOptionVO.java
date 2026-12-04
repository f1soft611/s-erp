package egovframework.let.co.master.location.domain.model;

import java.io.Serializable;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/** 위치 선택 도움창 한 행. 사양서 3.7 */
@Schema(description = "위치 선택 도움창 행")
@Getter
@Setter
public class LocationPickerOptionVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "Location 코드", example = "A-01")
    private String locationCode;

    @Schema(description = "Location 이름", example = "A구역 1열")
    private String locationName;

    @Schema(description = "이 품목에 지정된 위치 여부(Y/N)", example = "Y")
    private String assignedAt;

    @Schema(description = "이 품목+창고의 기본 위치 여부(Y/N)", example = "Y")
    private String defaultAt;
}
