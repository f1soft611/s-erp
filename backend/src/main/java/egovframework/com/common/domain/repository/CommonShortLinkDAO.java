package egovframework.com.common.domain.repository;

import java.util.HashMap;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.com.common.domain.model.CommonShortLinkVO;

@Repository
public class CommonShortLinkDAO extends EgovAbstractMapper {
    public int insertInternal(String code, Long tenantId, String contentType, Long contentId, String createdBy) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("code", code);
        params.put("tenantId", tenantId);
        params.put("contentType", contentType);
        params.put("contentId", contentId);
        params.put("createdBy", createdBy);
        return insert("CommonShortLinkDAO.insertInternal", params);
    }

    public CommonShortLinkVO findByCode(String code) {
        return (CommonShortLinkVO) selectOne("CommonShortLinkDAO.findByCode", code);
    }

}
