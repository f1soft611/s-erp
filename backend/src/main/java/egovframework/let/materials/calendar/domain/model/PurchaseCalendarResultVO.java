package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PurchaseCalendarResultVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private List<PurchaseCalendarEventVO> events;
    private PurchaseCalendarSummaryVO summary;
}
