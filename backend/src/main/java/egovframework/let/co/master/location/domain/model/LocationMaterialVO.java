package egovframework.let.co.master.location.domain.model;

import java.io.Serializable;

import egovframework.let.system.history.change.service.HistoryIgnore;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/** Location에 지정된 품목 한 행(tb_warehouse_location_material). 사양서 3.4 */
@Schema(description = "Location 지정 품목")
@Getter
@Setter
public class LocationMaterialVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "품목 지정 ID", example = "5")
    private Long locationMaterialId;

    @Schema(description = "품목 ID", example = "10")
    private Long materialId;

    @Schema(description = "품목코드", example = "RM-0001")
    private String materialCode;

    @Schema(description = "품목명", example = "원료A")
    private String materialName;

    @HistoryIgnore
    @Schema(description = "규격")
    private String materialSpec;

    @HistoryIgnore
    @Schema(description = "단위", example = "KG")
    private String unit;

    @Schema(description = "기본 위치 여부(Y/N)", example = "Y")
    private String defaultAt;

    @HistoryIgnore
    @Schema(description = "같은 창고의 다른 지정 위치 코드(쉼표 구분, 표시용)", example = "A-02, B-01")
    private String otherLocations;
}
