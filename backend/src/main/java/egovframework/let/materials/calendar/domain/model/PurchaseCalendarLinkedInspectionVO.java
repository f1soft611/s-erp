package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PurchaseCalendarLinkedInspectionVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long qualityInspectionId;
    private Long qualityInspectionDetailId;
    private String inspectionNo;
    private String inspectionDt;
    private BigDecimal passQty;
    private BigDecimal failQty;
}
