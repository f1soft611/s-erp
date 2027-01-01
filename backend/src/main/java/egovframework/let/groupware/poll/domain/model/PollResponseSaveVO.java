package egovframework.let.groupware.poll.domain.model;

import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PollResponseSaveVO {
    private List<PollAnswerVO> answers;
}