package egovframework.let.groupware.poll.domain.model;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonIgnore;

import lombok.Getter;
import lombok.Setter;

/** 선택지. 저장 요청에서는 optionText 만 쓴다. */
@Getter
@Setter
public class PollOptionVO {
    private Long optionId;
    private int optionOrder;
    private String optionText;
    private Integer voteCount;
    private List<String> voters;

    @JsonIgnore
    private Long questionId;
}