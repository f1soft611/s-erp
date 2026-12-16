package egovframework.com.common.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.com.common.domain.model.CommonBookmarkItemVO;
import egovframework.com.common.domain.model.CommonReactionStateVO;

@Repository("commonReactionDAO")
public class CommonReactionDAO extends EgovAbstractMapper {

    /** params: tenantId, targetType, targetId, reactionType, userId. 이미 있으면 무시한다. */
    public int insertReaction(Map<String, Object> params) throws Exception {
        return insert("CommonReactionDAO.insertReaction", params);
    }

    /** params: tenantId, targetType, targetId, reactionType, userId. */
    public int deleteReaction(Map<String, Object> params) throws Exception {
        return delete("CommonReactionDAO.deleteReaction", params);
    }

    /** params: tenantId, userId, limit, beforeReactionId(선택). reaction_id 내림차순. title은 원본이 없거나 삭제되면 null. */
    public List<CommonBookmarkItemVO> selectBookmarks(Map<String, Object> params) throws Exception {
        return selectList("CommonReactionDAO.selectBookmarks", params);
    }

    /** params: tenantId, userId, targetType, targetIds. 행이 있는 대상만 돌려준다. */
    public List<CommonReactionStateVO> selectReactionSummary(Map<String, Object> params) throws Exception {
        return selectList("CommonReactionDAO.selectReactionSummary", params);
    }
}
