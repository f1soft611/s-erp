package egovframework.let.groupware.poll.domain.model;

import lombok.Getter;
import lombok.Setter;

/** 대상 글의 상태(잠금 없이 조회). 문서는 status·writerId(기안자), 공지는 writerId 만 쓴다. */
@Getter
@Setter
public class PollOwnerRowVO {
    private Long ownerId;
    private String status;
    private String writerId;
    /** Works 글이 속한 방 */
    private Long roomId;
}