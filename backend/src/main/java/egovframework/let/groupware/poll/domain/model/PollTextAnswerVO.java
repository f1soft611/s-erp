package egovframework.let.groupware.poll.domain.model;

import lombok.Getter;
import lombok.Setter;

/** 설문 작성자에게만 보이는 주관식 답. 익명이면 respondentName 은 null. */
@Getter
@Setter
public class PollTextAnswerVO {
    private String answerText;
    private String respondentName;
}