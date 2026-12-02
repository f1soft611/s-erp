package egovframework.com.common.domain.repository;

import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

@Repository("commentOwnerDAO")
public class CommentOwnerDAO extends EgovAbstractMapper {

    /** params: tenantId, ownerId, ownerType(CommentOwner 이름). */
    public boolean selectOwnerExists(Map<String, Object> params) throws Exception {
        Object found = selectOne("CommentOwnerDAO.selectOwnerExists", params);
        return found != null;
    }
}
