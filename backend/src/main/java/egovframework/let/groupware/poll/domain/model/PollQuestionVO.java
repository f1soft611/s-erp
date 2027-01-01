package egovframework.let.groupware.poll.domain.model;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonIgnore;

import lombok.Getter;
import lombok.Setter;

/** 문항. 저장 요청에서는 questionType·questionText·requiredYn·options 만 쓴다. */
@Getter
@Setter
public class PollQuestionVO {
    private Long questionId;
    private int questionOrder;
    private String questionType;
    private String questionText;
    private String requiredYn;
    private List<PollOptionVO> options;
    private List<PollTextAnswerVO> textAnswers;

    @JsonIgnore
    private Long pollId;
}