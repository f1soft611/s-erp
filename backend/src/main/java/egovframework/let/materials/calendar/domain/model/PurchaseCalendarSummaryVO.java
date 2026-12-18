package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PurchaseCalendarSummaryVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private int totalOrders;
    private int receivedCount;
    private int inspectWaitingCount;
    private int lateCount;
    private int closingWaitingCount;
}
