package egovframework.let.co.master.location.domain.model;

import java.io.Serializable;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/** 품목 지정 일괄 저장 결과. 사양서 3.5 */
@Schema(description = "품목 지정 일괄 저장 결과")
@Getter
@Setter
public class LocationMaterialBatchSaveResultVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "저장 후 지정 품목 목록")
    private List<LocationMaterialVO> items;
}
