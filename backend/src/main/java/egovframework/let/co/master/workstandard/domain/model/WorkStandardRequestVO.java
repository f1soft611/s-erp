package egovframework.let.co.master.workstandard.domain.model;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonProperty;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Schema(description = "작업표준서 aggregate 저장 요청")
public class WorkStandardRequestVO {
    private Long materialId;
    private String materialTypeCode;
    private String changeType;
    @Schema(accessMode = Schema.AccessMode.READ_ONLY, description = "서버가 생성한 작업표준서 번호")
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private String managementNo;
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
        private String inputMaterials;
        private String description;
        private Boolean important;
        private String place;
        private String equipment;
        private String container;
        private String method;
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
        private String itemName;
        private String box;
        private BigDecimal qty;
        private BigDecimal area;
        private BigDecimal workMinutes;
        private String remark;
    }

    @Getter
    @Setter
    public static class FormulaRow {
        private Long formulaDetailId;
        private String inputOrder;
        private Long materialId;
        private BigDecimal contentPercent;
        private String consumeProcess;
        private String bomType;
        private Boolean materialDissolving;
        private LocalDate validFrom;
        private LocalDate validTo;
    }

    @Getter
    @Setter
    public static class SubMaterialRow {
        private Long subMaterialDetailId;
        private Long materialId;
        private BigDecimal requiredQty;
        private String consumeProcess;
        private String bomType;
        private LocalDate validFrom;
        private LocalDate validTo;
    }

    @Getter
    @Setter
    public static class SetProductRow {
        private Long setProductDetailId;
        private Long materialId;
        private BigDecimal qty;
        private String remark;
    }
}
