package egovframework.let.co.master.location.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import egovframework.let.system.history.change.service.HistoryIgnore;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 창고 Location 한 행(tb_warehouse_location). 목록 응답과 변경 이력 스냅샷에 함께 쓴다.
 * 사양서 docs/spec/20261204/20261204_014_창고Location_품목기본위치_상세사양서.md 2.1, 3.1
 */
@Schema(description = "창고 Location")
@Getter
@Setter
public class LocationVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "Location ID", example = "1")
    private Long locationId;

    @Schema(description = "창고 ID", example = "3")
    private Long warehouseId;

    @HistoryIgnore
    @Schema(description = "창고코드(변경 이력 문서번호용)", example = "001")
    private String warehouseCode;

    @HistoryIgnore
    @Schema(description = "창고명", example = "원자재창고")
    private String warehouseName;

    @Schema(description = "Location 코드. 미지정 시스템 행은 빈 문자열", example = "A-01")
    private String locationCode;

    @Schema(description = "Location 이름. 미지정 시스템 행은 미지정", example = "A구역 1열")
    private String locationName;

    @Schema(description = "미지정 시스템 행 여부(Y/N)", example = "N")
    private String systemAt;

    @Schema(description = "사용 여부(Y/N). N은 추가 입고 불가", example = "Y")
    private String useAt;

    @Schema(description = "정렬 순서", example = "10")
    private Integer sortOrder;

    @Schema(description = "비고")
    private String remark;

    @HistoryIgnore
    @Schema(description = "지정 품목 수", example = "3")
    private Integer materialCount;

    @HistoryIgnore
    @Schema(description = "현재고 합계", example = "120")
    private BigDecimal stockQty;

    @Schema(description = "지정 품목 목록(변경 이력 스냅샷에서만 채운다)")
    private List<LocationMaterialVO> materials;

    @Schema(description = "등록일시")
    private LocalDateTime createdAt;

    @Schema(description = "수정일시")
    private LocalDateTime updatedAt;
}
