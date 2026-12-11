package egovframework.let.pr.order.create.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 생산지시 포장계획(완제품, EA) 조회 결과를 전달하는 VO 클래스.
 *
 * @author S-ERP
 * @since 2026.12.10
 * @version 1.0
 */
@Schema(description = "생산지시 포장계획 조회 결과 모델")
@Getter
@Setter
public class ProductionPackageVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "포장계획 ID", example = "101")
    private Long productionPackageId;

    @Schema(description = "포장계획 문서번호", example = "PP-20261210-0001")
    private String packageNo;

    @Schema(description = "생산일자", example = "2026-12-11")
    private LocalDate productionDt;

    @Schema(description = "완제품(품규) 품목 ID", example = "135")
    private Long materialId;

    @Schema(description = "품목코드", example = "000135")
    private String materialCode;

    @Schema(description = "품목명", example = "다크70 바 50g")
    private String materialName;

    @Schema(description = "규격", example = "50g / 개별 포장")
    private String materialSpec;

    @Schema(description = "단위", example = "EA")
    private String unit;

    @Schema(description = "판당수량(품목관리). 공정계획 생성의 판수 환산 기준, 없으면 생성 불가", example = "400")
    private BigDecimal plateQty;

    @Schema(description = "완제품 자신의 중량(g)")
    private BigDecimal materialWeight;

    @Schema(description = "품군(그룹)의 단위 코드(공통코드 ITEM_UNIT, 예: PLATE/KG/G/EA)")
    private String groupUnit;

    @Schema(description = "품군(반제품) 품목 ID", example = "131")
    private Long groupMaterialId;

    @Schema(description = "품군 품목코드", example = "000131")
    private String groupMaterialCode;

    @Schema(description = "품군 품목명", example = "다크70 초콜릿 베이스")
    private String groupMaterialName;

    @Schema(description = "출처: SALES_ORDER(수주참조) / DIRECT(직접선택)", example = "SALES_ORDER")
    private String sourceType;

    @Schema(description = "수주 헤더 ID")
    private Long salesOrderId;

    @Schema(description = "수주번호", example = "SO-20261210-0001")
    private String orderNo;

    @Schema(description = "수주 상세 ID")
    private Long salesOrderDetailId;

    @Schema(description = "거래처 ID")
    private Long customerId;

    @Schema(description = "거래처명")
    private String customerName;

    @Schema(description = "생산량(EA)", example = "4000")
    private BigDecimal qtyEa;

    @Schema(description = "납기일", example = "2026-12-11")
    private LocalDate deliveryDt;

    @Schema(description = "비고")
    private String remark;

    @Schema(description = "Y 정상 / N 취소(선택 행 삭제)", example = "Y")
    private String useAt;

    @Schema(description = "Y면 생산실적입력 대상에서 제외(선택 행 삭제와는 별개의 가벼운 취소 플래그)", example = "N")
    private String cancelAt;

    @Schema(description = "Y면 외주발주(외주 위탁생산) 대상. 체크만 가능, 구매 발주 연동은 추후 기능", example = "N")
    private String outsourcedAt;

    @Schema(description = "포장설비 ID(tb_equipment_info)")
    private Long equipmentId;

    @Schema(description = "포장설비 코드")
    private String equipmentCode;

    @Schema(description = "포장설비명")
    private String equipmentName;

    @Schema(description = "수주구분(공통코드 SALES_ORDER_TYPE 항목 코드, 수주참조일 때만)", example = "NORMAL")
    private String orderType;

    @Schema(description = "수주구분명")
    private String orderTypeName;

    @Schema(description = "작업표준서 ID(품목 기준 최신 리비전)")
    private Long workStandardId;

    @Schema(description = "작업표준서번호")
    private String workStandardNo;

    @Schema(description = "연결된 배치(공정계획) 수", example = "1")
    private Integer batchCount;

    @Schema(description = "등록자 로그인 ID")
    private String createdBy;

    @Schema(description = "등록일시")
    private LocalDateTime createdAt;

    @Schema(description = "최종 수정자 로그인 ID")
    private String updatedBy;

    @Schema(description = "최종 수정일시")
    private LocalDateTime updatedAt;
}
