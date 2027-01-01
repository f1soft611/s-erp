package egovframework.let.groupware.poll.service;

import java.util.List;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.poll.domain.model.PollResponseSaveVO;
import egovframework.let.groupware.poll.domain.model.PollSyncVO;
import egovframework.let.groupware.poll.domain.model.PollVO;

public interface PollService {

    /** 조회할 수 있는 대상의 투표·설문만 돌려준다(대상별 sortNo 순). */
    List<PollVO> list(LoginVO user, String ownerType, List<Long> ownerIds) throws Exception;

    /** 한 대상의 투표·설문을 요청 목록으로 맞춘다. */
    List<PollVO> sync(LoginVO user, String ownerType, Long ownerId, PollSyncVO input) throws Exception;

    /** 응답을 저장하거나 덮어쓴다. */
    PollVO respond(LoginVO user, Long pollId, PollResponseSaveVO input) throws Exception;
}