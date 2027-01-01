package egovframework.let.groupware.poll.domain.model;

import java.util.List;

import lombok.Getter;
import lombok.Setter;

/** 저장 요청의 투표·설문 하나. 새 항목은 pollId 가 null. endAt 은 YYYY-MM-DDTHH:mm. */
@Getter
@Setter
public class PollSaveVO {
    private Long pollId;
    private String pollType;
    private String title;
    private String anonymousYn;
    private String endAt;
    private List<PollQuestionVO> questions;
}