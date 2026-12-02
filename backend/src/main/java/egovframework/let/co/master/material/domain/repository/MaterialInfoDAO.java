package egovframework.let.co.master.material.domain.repository;

import java.util.List;
import java.util.Map;
import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;
import egovframework.let.co.master.material.domain.model.MaterialInfoVO;
import egovframework.let.co.master.material.domain.model.MaterialInfoOptionVO;

@Repository("materialInfoDAO")
public class MaterialInfoDAO extends EgovAbstractMapper {
    public List<MaterialInfoVO> selectMaterialList(Map<String, Object> params) throws Exception {
        return selectList("MaterialInfoDAO.selectMaterialList", params);
    }
    public MaterialInfoVO selectMaterialById(Map<String, Object> params) throws Exception {
        return selectOne("MaterialInfoDAO.selectMaterialById", params);
    }
    public List<MaterialInfoVO> selectMaterialsByIds(Map<String, Object> params) throws Exception {
        return selectList("MaterialInfoDAO.selectMaterialsByIds", params);
    }
    public List<MaterialInfoVO> selectChildrenByParentIds(Map<String, Object> params) throws Exception {
        return selectList("MaterialInfoDAO.selectChildrenByParentIds", params);
    }
    public Long selectActiveChildCount(Map<String, Object> params) throws Exception {
        return selectOne("MaterialInfoDAO.selectActiveChildCount", params);
    }
    public Long selectMaterialIdByCode(Map<String, Object> params) throws Exception {
        return selectOne("MaterialInfoDAO.selectMaterialIdByCode", params);
    }
    public Long insertMaterial(Map<String, Object> params) throws Exception {
        return selectOne("MaterialInfoDAO.insertMaterial", params);
    }
    public int updateMaterial(Map<String, Object> params) throws Exception {
        return update("MaterialInfoDAO.updateMaterial", params);
    }
    public int updateParentAt(Map<String, Object> params) throws Exception {
        return update("MaterialInfoDAO.updateParentAt", params);
    }
    public String selectCustomerNameByCode(Map<String, Object> params) throws Exception {
        return selectOne("MaterialInfoDAO.selectCustomerNameByCode", params);
    }
    public String selectLoginCodeByUserId(Map<String, Object> params) throws Exception {
        return selectOne("MaterialInfoDAO.selectLoginCodeByUserId", params);
    }
    public List<MaterialInfoOptionVO> selectWarehouseOptions(Map<String, Object> params) throws Exception {
        return selectList("MaterialInfoDAO.selectWarehouseOptions", params);
    }
    public List<MaterialInfoOptionVO> selectMaterialOptions(Map<String, Object> params) throws Exception {
        return selectList("MaterialInfoDAO.selectMaterialOptions", params);
    }
}
