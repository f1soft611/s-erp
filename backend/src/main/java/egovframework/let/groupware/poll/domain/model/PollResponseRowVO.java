package egovframework.let.groupware.poll.domain.model;

import lombok.Getter;
import lombok.Setter;

/** 응답 헤더 조회 행. 익명 투표·설문이면 respondentName 은 SQL 에서부터 null. */
@Getter
@Setter
public class PollResponseRowVO {
    private Long responseId;
    private Long pollId;
    private Long respondentUserId;
    private String respondentName;
    private String respondedAt;
}