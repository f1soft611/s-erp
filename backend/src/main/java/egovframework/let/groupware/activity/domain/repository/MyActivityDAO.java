package egovframework.let.groupware.activity.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.groupware.activity.domain.model.MyActivityItemVO;

@Repository("myActivityDAO")
public class MyActivityDAO extends EgovAbstractMapper {

    /**
     * params: tenantId, userIds(로그인 ID와 사용자 번호), kind, moduleCd, fromAt, toBefore, cursorAt·cursorSource·cursorId, limit.
     * 발생시각·출처순번·출처ID 내림차순.
     */
    public List<MyActivityItemVO> selectActivities(Map<String, Object> params) throws Exception {
        return selectList("MyActivityDAO.selectActivities", params);
    }
}
