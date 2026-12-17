package egovframework.let.sales.calendar.domain.model;

import java.io.Serializable;
import java.util.ArrayList;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class SalesCalendarOrderLineDetailVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private SalesCalendarEventVO event;
    /** 수주 문서의 작성자(조회 전용 표시). 없으면 null. */
    private SalesCalendarAuthorVO author;
    private List<SalesCalendarEventVO> plans = new ArrayList<SalesCalendarEventVO>();
}
