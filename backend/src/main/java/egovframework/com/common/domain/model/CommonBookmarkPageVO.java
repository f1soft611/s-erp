package egovframework.com.common.domain.model;

import java.io.Serializable;
import java.util.ArrayList;
import java.util.List;

public class CommonBookmarkPageVO implements Serializable {
    private static final long serialVersionUID = 1L;

    private List<CommonBookmarkItemVO> items = new ArrayList<CommonBookmarkItemVO>();
    private boolean hasNext;
    private Long nextBeforeReactionId;

    public List<CommonBookmarkItemVO> getItems() { return items; }
    public void setItems(List<CommonBookmarkItemVO> items) { this.items = items; }
    public boolean isHasNext() { return hasNext; }
    public void setHasNext(boolean hasNext) { this.hasNext = hasNext; }
    public Long getNextBeforeReactionId() { return nextBeforeReactionId; }
    public void setNextBeforeReactionId(Long nextBeforeReactionId) { this.nextBeforeReactionId = nextBeforeReactionId; }
}
