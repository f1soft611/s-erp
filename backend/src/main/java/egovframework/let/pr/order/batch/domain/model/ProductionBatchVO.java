package egovframework.let.pr.order.batch.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 생산지시 배합(공정)계획/배치 조회 결과를 전달하는 VO 클래스.
 *
 * @author S-ERP
 * @since 2026.12.10
 * @version 1.0
 */
@Schema(description = "생산지시 배치(공정계획) 조회 결과 모델")
@Getter
@Setter
public class ProductionBatchVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "배치 ID", example = "11")
    private Long productionBatchId;

    @Schema(description = "배치 문서번호", example = "PB-20261211-0001")
    private String batchNo;

    @Schema(description = "배합일자(생산일자)", example = "2026-12-11")
    private LocalDate productionDt;

    @Schema(description = "계량일자. 배합일자보다 이전이거나 같아야 함", example = "2026-12-11")
    private LocalDate weighingDt;

    @Schema(description = "품군(반제품) 품목 ID")
    private Long groupMaterialId;

    @Schema(description = "품군 품목코드")
    private String groupMaterialCode;

    @Schema(description = "품군 품목명")
    private String groupMaterialName;

    @Schema(description = "같은 생성 작업에서 나온 배치 순번(1부터)", example = "1")
    private Integer batchSeq;

    @Schema(description = "이 배치의 수량(기준에 따라 판수·개수·중량 중 하나)", example = "15")
    private BigDecimal batchQty;

    @Schema(description = "배합기준: PLATE(판)·COUNT(개수)·WEIGHT(중량)", example = "PLATE")
    private String qtyBasis;

    @Schema(description = "표시용 단위 라벨(판 기준은 \"판\" 고정, 그 외는 품군의 unit)", example = "판")
    private String qtyUnit;

    @Schema(description = "연결된 포장계획 수", example = "2")
    private Integer packageCount;

    @Schema(description = "단위(품군 품목 기준)")
    private String unit;

    @Schema(description = "재고수량. 아직 재고 모듈과 연결되지 않아 항상 비어 있음(후속 연동 예정)")
    private BigDecimal stockQty;

    @Schema(description = "납기일. 연결된 포장계획 중 가장 이른 납기일")
    private LocalDate deliveryDt;

    @Schema(description = "비고")
    private String remark;

    @Schema(description = "Y 정상 / N 취소(선택 행 삭제)", example = "Y")
    private String useAt;

    @Schema(description = "Y면 생산실적입력 대상에서 제외(선택 행 삭제와는 별개의 가벼운 취소 플래그)", example = "N")
    private String cancelAt;

    @Schema(description = "등록자 로그인 ID")
    private String createdBy;

    @Schema(description = "등록일시")
    private LocalDateTime createdAt;

    @Schema(description = "최종 수정자 로그인 ID")
    private String updatedBy;

    @Schema(description = "최종 수정일시")
    private LocalDateTime updatedAt;
}
