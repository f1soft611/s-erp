package egovframework.let.groupware.poll.service;

import java.util.List;
import java.util.Map;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.poll.domain.model.PollOwnerAccessVO;

/** 투표·설문이 붙는 대상 종류별 조회·편집·응답 판정. 대상 상태는 잠그지 않고 읽는다. */
public interface PollOwnerPolicy {

    /** DOCUMENT, NOTICE 등 대상 종류 */
    String ownerType();

    /** 조회할 수 있는 대상만 담는다. */
    Map<Long, PollOwnerAccessVO> readable(LoginVO user, List<Long> ownerIds) throws Exception;

    /** 조회할 수 없으면 404. */
    PollOwnerAccessVO require(LoginVO user, Long ownerId) throws Exception;
}