package egovframework.let.co.master.location.domain.model;

import java.io.Serializable;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/** 기본 위치 조회 결과(WMS 사용 여부 포함). 사양서 3.6 */
@Schema(description = "기본 위치 조회 결과")
@Getter
@Setter
public class LocationDefaultsVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "WMS(Location) 사용 여부", example = "true")
    private boolean wmsEnabled;

    @Schema(description = "품목+창고 기본 위치 목록. WMS 미사용이면 빈 목록")
    private List<LocationDefaultVO> defaults;
}
