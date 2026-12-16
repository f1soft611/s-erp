package egovframework.let.groupware.activity.domain.model;

import java.io.Serializable;
import java.util.ArrayList;
import java.util.List;

public class MyActivityPageVO implements Serializable {
    private static final long serialVersionUID = 1L;

    private List<MyActivityItemVO> items = new ArrayList<MyActivityItemVO>();
    private boolean hasNext;
    private String nextBefore;

    public List<MyActivityItemVO> getItems() { return items; }
    public void setItems(List<MyActivityItemVO> items) { this.items = items; }
    public boolean isHasNext() { return hasNext; }
    public void setHasNext(boolean hasNext) { this.hasNext = hasNext; }
    public String getNextBefore() { return nextBefore; }
    public void setNextBefore(String nextBefore) { this.nextBefore = nextBefore; }
}
