package egovframework.let.groupware.poll.domain.repository;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.groupware.poll.domain.model.PollAnswerRowVO;
import egovframework.let.groupware.poll.domain.model.PollOptionVO;
import egovframework.let.groupware.poll.domain.model.PollOwnerRowVO;
import egovframework.let.groupware.poll.domain.model.PollQuestionVO;
import egovframework.let.groupware.poll.domain.model.PollResponseRowVO;
import egovframework.let.groupware.poll.domain.model.PollVO;

/** 모든 조회·변경은 테넌트로 제한한다. */
@Repository("pollDAO")
public class PollDAO extends EgovAbstractMapper {

    public List<PollVO> selectPolls(Long tenantId, String ownerType, List<Long> ownerIds) {
        Map<String, Object> params = params(tenantId, "ownerType", ownerType);
        params.put("ownerIds", ownerIds);
        return selectList("PollDAO.selectPolls", params);
    }

    /** 저장 중 한 대상의 헤더 행을 잠근다. */
    public List<PollVO> selectPollsForUpdate(Long tenantId, String ownerType, Long ownerId) {
        Map<String, Object> params = params(tenantId, "ownerType", ownerType);
        params.put("ownerId", ownerId);
        return selectList("PollDAO.selectPollsForUpdate", params);
    }

    /** 응답 중 헤더 행을 잠근다. */
    public PollVO selectPollForUpdate(Long tenantId, Long pollId) {
        return selectOne("PollDAO.selectPollForUpdate", params(tenantId, "pollId", pollId));
    }

    public List<PollQuestionVO> selectQuestions(Long tenantId, List<Long> pollIds) {
        return selectList("PollDAO.selectQuestions", params(tenantId, "pollIds", pollIds));
    }

    public List<PollOptionVO> selectOptions(Long tenantId, List<Long> pollIds) {
        return selectList("PollDAO.selectOptions", params(tenantId, "pollIds", pollIds));
    }

    public List<PollResponseRowVO> selectResponses(Long tenantId, List<Long> pollIds) {
        return selectList("PollDAO.selectResponses", params(tenantId, "pollIds", pollIds));
    }

    public List<Long> selectRespondedPollIds(Long tenantId, List<Long> pollIds) {
        return selectList("PollDAO.selectRespondedPollIds", params(tenantId, "pollIds", pollIds));
    }

    public List<PollAnswerRowVO> selectAnswers(Long tenantId, List<Long> pollIds) {
        return selectList("PollDAO.selectAnswers", params(tenantId, "pollIds", pollIds));
    }

    public Long insertPoll(Long tenantId, PollVO poll) {
        return selectOne("PollDAO.insertPoll", values(tenantId, poll));
    }

    public int updatePoll(Long tenantId, PollVO poll, String updatedBy) {
        Map<String, Object> params = values(tenantId, poll);
        params.put("pollId", poll.getPollId());
        params.put("updatedBy", updatedBy);
        return update("PollDAO.updatePoll", params);
    }

    public int updatePollSchedule(Long tenantId, Long pollId, String endAt, int sortNo, String updatedBy) {
        Map<String, Object> params = params(tenantId, "pollId", pollId);
        params.put("endAt", endAt);
        params.put("sortNo", sortNo);
        params.put("updatedBy", updatedBy);
        return update("PollDAO.updatePollSchedule", params);
    }

    public int softDeletePoll(Long tenantId, Long pollId, String updatedBy) {
        Map<String, Object> params = params(tenantId, "pollId", pollId);
        params.put("updatedBy", updatedBy);
        return update("PollDAO.softDeletePoll", params);
    }

    public int deleteQuestions(Long tenantId, Long pollId) {
        return delete("PollDAO.deleteQuestions", params(tenantId, "pollId", pollId));
    }

    public Long insertQuestion(Long tenantId, Long pollId, PollQuestionVO question) {
        Map<String, Object> params = params(tenantId, "pollId", pollId);
        params.put("questionOrder", question.getQuestionOrder());
        params.put("questionType", question.getQuestionType());
        params.put("questionText", question.getQuestionText());
        params.put("requiredYn", question.getRequiredYn());
        return selectOne("PollDAO.insertQuestion", params);
    }

    public int insertOptions(Long tenantId, Long questionId, List<PollOptionVO> options) {
        Map<String, Object> params = params(tenantId, "questionId", questionId);
        params.put("options", options);
        return insert("PollDAO.insertOptions", params);
    }

    public Long upsertResponse(Long tenantId, Long pollId, Long userId) {
        Map<String, Object> params = params(tenantId, "pollId", pollId);
        params.put("userId", userId);
        return selectOne("PollDAO.upsertResponse", params);
    }

    public int deleteAnswers(Long tenantId, Long responseId) {
        return delete("PollDAO.deleteAnswers", params(tenantId, "responseId", responseId));
    }

    public int insertAnswers(Long tenantId, Long responseId, List<PollAnswerRowVO> answers) {
        Map<String, Object> params = params(tenantId, "responseId", responseId);
        params.put("answers", answers);
        return insert("PollDAO.insertAnswers", params);
    }

    /** 전자결재 문서 상태(잠금 없음). */
    public List<PollOwnerRowVO> selectDocumentOwners(Long tenantId, List<Long> ownerIds) {
        return selectList("PollDAO.selectDocumentOwners", params(tenantId, "ownerIds", ownerIds));
    }

    /** 미삭제 공지(잠금 없음). */
    public List<PollOwnerRowVO> selectNoticeOwners(Long tenantId, List<Long> ownerIds) {
        return selectList("PollDAO.selectNoticeOwners", params(tenantId, "ownerIds", ownerIds));
    }

    /** 미삭제 Works 글(잠금 없음). */
    public List<PollOwnerRowVO> selectWorkspacePostOwners(Long tenantId, List<Long> ownerIds) {
        return selectList("PollDAO.selectWorkspacePostOwners", params(tenantId, "ownerIds", ownerIds));
    }

    private Map<String, Object> params(Long tenantId, String key, Object value) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put(key, value);
        return params;
    }

    private Map<String, Object> values(Long tenantId, PollVO poll) {
        Map<String, Object> params = params(tenantId, "ownerType", poll.getOwnerType());
        params.put("ownerId", poll.getOwnerId());
        params.put("pollType", poll.getPollType());
        params.put("title", poll.getTitle());
        params.put("anonymousYn", poll.getAnonymousYn());
        params.put("endAt", poll.getEndAt());
        params.put("sortNo", poll.getSortNo());
        params.put("createdBy", poll.getCreatedBy());
        return params;
    }
}
