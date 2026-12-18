package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PurchaseCalendarOrderLineDetailVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private PurchaseCalendarEventVO event;
    private PurchaseCalendarAuthorVO author;
    private List<PurchaseCalendarLinkedArrivalVO> linkedArrivals;
    private List<PurchaseCalendarLinkedInspectionVO> linkedInspections;
    private List<PurchaseCalendarLinkedReceiptVO> linkedReceipts;
}
