package egovframework.let.co.master.workstandard.domain.model;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkStandardHeaderVO {
    private Long workStandardId;
    private Long tenantId;
    private Long materialId;
    private Short revision;
    private String itemKind;
    private Long groupMaterialId;
    private Short groupRevision;
    private String changeTypeCode;
    @Schema(description = "리비전별 변경구분 공통코드 목록")
    private List<String> changeTypeCodes;
    private String workStandardNo;
    private String managementNo;
    private String changeReason;
    private LocalDate applyStartDt;
    private LocalDate applyEndDt;
    private LocalDate establishedDt;
    private LocalDate revisedDt;
    private Long productionManagerId;
    private Long researcherId;
    private Long salesManagerId;
    private Long actorId;
    private LocalDateTime expectedUpdatedAt;
    private LocalDateTime createdAt;
    private Long createdBy;
    private LocalDateTime updatedAt;
    private Long updatedBy;
    private String materialCode;
    private String materialName;
    private String materialSpec;
    private String materialDivisionCode;
    private String unit;
    private String changeTypeName;
    private String groupMaterialCode;
    private String groupMaterialName;
    private String createdByName;
    private String createdByProfileImage;
    private String createdByLoginCode;
    private String updatedByName;
    private String updatedByLoginCode;
    private String productionManagerName;
    private String researcherName;
    private String salesManagerName;
}
