package egovframework.let.groupware.poll.domain.model;

import java.util.List;

import lombok.Getter;
import lombok.Setter;

/** 한 대상의 투표·설문 전체 목록. 목록에 없는 기존 항목은 삭제한다. */
@Getter
@Setter
public class PollSyncVO {
    private List<PollSaveVO> polls;
}