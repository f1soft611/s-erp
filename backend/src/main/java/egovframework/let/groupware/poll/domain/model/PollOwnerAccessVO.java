package egovframework.let.groupware.poll.domain.model;

import lombok.Getter;

/** 대상 정책이 판정한 현재 사용자의 편집·응답 가능 여부. */
@Getter
public class PollOwnerAccessVO {
    private final boolean editable;
    private final boolean respondable;
    private final String respondBlockedMessage;

    public PollOwnerAccessVO(boolean editable, boolean respondable, String respondBlockedMessage) {
        this.editable = editable;
        this.respondable = respondable;
        this.respondBlockedMessage = respondBlockedMessage;
    }
}