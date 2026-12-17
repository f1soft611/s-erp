package egovframework.let.sales.calendar.domain.model;

import java.io.Serializable;
import java.util.ArrayList;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class SalesCalendarPlanDetailVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private SalesCalendarEventVO event;
    private List<SalesCalendarLinkedDeliveryVO> deliveries = new ArrayList<SalesCalendarLinkedDeliveryVO>();
}
