package egovframework.let.sales.calendar.domain.model;

import java.io.Serializable;
import java.util.ArrayList;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class SalesCalendarResultVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private List<SalesCalendarEventVO> events = new ArrayList<SalesCalendarEventVO>();
    private SalesCalendarSummaryVO summary = new SalesCalendarSummaryVO();
}
