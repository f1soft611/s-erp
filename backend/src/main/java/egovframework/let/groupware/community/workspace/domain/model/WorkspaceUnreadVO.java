package egovframework.let.groupware.community.workspace.domain.model;

/** 방별 안 읽은 글 수. */
public class WorkspaceUnreadVO {

    private Long roomId;
    private int count;

    public Long getRoomId() {
        return roomId;
    }

    public void setRoomId(Long roomId) {
        this.roomId = roomId;
    }

    public int getCount() {
        return count;
    }

    public void setCount(int count) {
        this.count = count;
    }
}
