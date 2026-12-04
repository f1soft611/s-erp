package egovframework.let.co.master.location.domain.model;

import java.io.Serializable;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/** 품목 지정 일괄 저장 요청. 사양서 3.5 */
@Schema(description = "품목 지정 일괄 저장 요청")
@Getter
@Setter
public class LocationMaterialBatchSaveRequestVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "등록 행")
    private List<LocationMaterialSaveRowVO> created;

    @Schema(description = "수정 행")
    private List<LocationMaterialSaveRowVO> updated;

    @Schema(description = "해제할 품목 지정 ID")
    private List<Long> deleted;
}
