package egovframework.let.co.master.workstandard.domain.model;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Schema(description = "작업표준서 aggregate 저장 요청")
public class WorkStandardRequestVO {
    private Long materialId;
    private String changeType;
    @Schema(description = "일반 수정·버전 갱신에서 저장할 변경구분 공통코드 목록")
    private List<String> changeTypeCodes;
    @Schema(description = "사용자가 입력하는 관리번호(필수, 테넌트 내 유일)")
    private String managementNo;
    @Schema(description = "버전 갱신 변경사유(선택, 최대 500자). 신규 등록·수정에서는 사용하지 않음")
    private String changeReason;
    private LocalDate applyStartDt;
    private LocalDate applyEndDt;
    private LocalDate establishedDt;
    private LocalDate revisedDt;
    private Long productionManagerId;
    private Long researcherId;
    private Long salesManagerId;
    private LocalDateTime expectedUpdatedAt;
    private List<ProcessRow> processRows;
    private List<FormulaRow> formulaRows;
    private List<SubMaterialRow> subMaterialRows;
    private List<SetProductRow> setProductRows;

    @Getter
    @Setter
    public static class ProcessRow {
        private Long processDetailId;
        private Long processMapId;
        @Schema(description = "투입원료로 연결할 배합비 행의 clientKey 목록(투입 순서대로)")
        private List<String> inputFormulaKeys;
        private String description;
        private Boolean important;
        private BigDecimal tempFrom;
        private BigDecimal tempTo;
        private BigDecimal tempTol;
        private BigDecimal durationFrom;
        private BigDecimal durationTo;
        private BigDecimal durationTol;
        private BigDecimal rpmFrom;
        private BigDecimal rpmTo;
        private BigDecimal rpmTol;
        private String filterTool;
        private BigDecimal filterValue;
        private String filterUnit;
        private String remark;
    }

    @Getter
    @Setter
    public static class FormulaRow {
        private Long formulaDetailId;
        @Schema(description = "요청 범위 내 배합비 행 식별 키(선택). 공정행 inputFormulaKeys가 참조한다")
        private String clientKey;
        private String inputOrder;
        private Long materialId;
        private BigDecimal contentWeight;
        private BigDecimal contentPercent;
        private String bomType;
        private Boolean materialDissolving;
    }

    @Getter
    @Setter
    public static class SubMaterialRow {
        private Long subMaterialDetailId;
        private Long materialId;
        private BigDecimal requiredQty;
        private String consumeProcess;
        private String bomType;
    }

    @Getter
    @Setter
    public static class SetProductRow {
        private Long setProductDetailId;
        private Long materialId;
        private BigDecimal qty;
        private String consumeProcess;
        private String bomType;
        private String remark;
    }
}
