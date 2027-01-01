package egovframework.let.groupware.poll.domain.model;

import lombok.Getter;
import lombok.Setter;

/** 답변 조회·저장 행. 선택지 1개당 1행, 주관식은 answerText. */
@Getter
@Setter
public class PollAnswerRowVO {
    private Long responseId;
    private Long questionId;
    private Long optionId;
    private String answerText;
}