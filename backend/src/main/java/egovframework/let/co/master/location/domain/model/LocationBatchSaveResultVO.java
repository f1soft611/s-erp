package egovframework.let.co.master.location.domain.model;

import java.io.Serializable;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/** Location 일괄 저장 결과. 사양서 3.2·3.3 */
@Schema(description = "Location 일괄 저장 결과")
@Getter
@Setter
public class LocationBatchSaveResultVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "등록 건수", example = "1")
    private int createdCount;

    @Schema(description = "수정 건수", example = "1")
    private int updatedCount;

    @Schema(description = "실제 삭제 건수", example = "1")
    private int deletedCount;

    @Schema(description = "삭제 요청 중 참조가 있어 미사용으로 전환한 건수", example = "0")
    private int disabledCount;

    @Schema(description = "저장 후 창고의 Location 목록")
    private List<LocationVO> items;
}
