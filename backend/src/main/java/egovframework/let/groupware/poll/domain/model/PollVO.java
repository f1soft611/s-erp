package egovframework.let.groupware.poll.domain.model;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonIgnore;

import lombok.Getter;
import lombok.Setter;

/** 화면에 내보내는 투표·설문. 공개 규칙에 따라 표수·이름·주관식 답은 null 이다. */
@Getter
@Setter
public class PollVO {
    private Long pollId;
    private String ownerType;
    private Long ownerId;
    private String pollType;
    private String title;
    private String anonymousYn;
    private String endAt;
    private boolean ended;
    private boolean canRespond;
    private boolean creator;
    private boolean locked;
    private boolean resultVisible;
    private int respondentCount;
    private List<PollQuestionVO> questions;
    private List<PollAnswerVO> myAnswers;
    private String myRespondedAt;

    @JsonIgnore
    private String createdBy;
    @JsonIgnore
    private int sortNo;
}