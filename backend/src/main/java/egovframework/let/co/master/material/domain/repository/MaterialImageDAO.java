package egovframework.let.co.master.material.domain.repository;

import java.util.List;
import java.util.Map;
import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;
import egovframework.let.co.master.material.domain.model.MaterialImageContentVO;
import egovframework.let.co.master.material.domain.model.MaterialImageVO;

@Repository("materialImageDAO")
public class MaterialImageDAO extends EgovAbstractMapper {
    public String selectMaterialCode(Map<String, Object> params) throws Exception {
        return selectOne("MaterialImageDAO.selectMaterialCode", params);
    }
    public String selectMaterialCodeForUpdate(Map<String, Object> params) throws Exception {
        return selectOne("MaterialImageDAO.selectMaterialCodeForUpdate", params);
    }
    public List<MaterialImageVO> selectImages(Map<String, Object> params) throws Exception {
        return selectList("MaterialImageDAO.selectImages", params);
    }
    public MaterialImageContentVO selectImageContent(Map<String, Object> params) throws Exception {
        return selectOne("MaterialImageDAO.selectImageContent", params);
    }
    public Integer selectMaxSortSeq(Map<String, Object> params) throws Exception {
        return selectOne("MaterialImageDAO.selectMaxSortSeq", params);
    }
    public Long insertImage(Map<String, Object> params) throws Exception {
        return selectOne("MaterialImageDAO.insertImage", params);
    }
    public int deleteImage(Map<String, Object> params) throws Exception {
        return delete("MaterialImageDAO.deleteImage", params);
    }
    public String selectLoginCodeByUserId(Map<String, Object> params) throws Exception {
        return selectOne("MaterialImageDAO.selectLoginCodeByUserId", params);
    }
}
