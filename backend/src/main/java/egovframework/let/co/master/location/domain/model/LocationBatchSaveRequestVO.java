package egovframework.let.co.master.location.domain.model;

import java.io.Serializable;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/** Location 일괄 저장 요청. 사양서 3.2 */
@Schema(description = "Location 일괄 저장 요청")
@Getter
@Setter
public class LocationBatchSaveRequestVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "창고 ID", example = "3")
    private Long warehouseId;

    @Schema(description = "등록 행")
    private List<LocationSaveRowVO> created;

    @Schema(description = "수정 행")
    private List<LocationSaveRowVO> updated;

    @Schema(description = "삭제할 Location ID. 참조가 있으면 미사용으로 전환한다")
    private List<Long> deleted;
}
