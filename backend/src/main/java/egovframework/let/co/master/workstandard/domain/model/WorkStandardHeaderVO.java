package egovframework.let.co.master.workstandard.domain.model;

import java.time.LocalDate;
import java.time.LocalDateTime;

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
    private String materialTypeCode;
    private String changeTypeCode;
    private String managementNo;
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
    private String unit;
    private String materialTypeName;
    private String changeTypeName;
    private String groupMaterialCode;
    private String groupMaterialName;
    private String productionManagerName;
    private String researcherName;
    private String salesManagerName;
}
