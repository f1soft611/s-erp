package egovframework.let.groupware.poll.domain.model;

import java.util.List;

import lombok.Getter;
import lombok.Setter;

/** 문항 하나의 답(응답 요청과 내 응답). */
@Getter
@Setter
public class PollAnswerVO {
    private Long questionId;
    private List<Long> optionIds;
    private String answerText;
}