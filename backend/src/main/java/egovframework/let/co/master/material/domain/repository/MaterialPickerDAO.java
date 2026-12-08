package egovframework.let.co.master.material.domain.repository;

import java.util.List;
import java.util.Map;
import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;
import egovframework.let.co.master.material.domain.model.MaterialPickerVO;

@Repository("materialPickerDAO")
public class MaterialPickerDAO extends EgovAbstractMapper {
    public List<MaterialPickerVO> selectPickerMaterials(Map<String, Object> params) throws Exception {
        return selectList("MaterialPickerDAO.selectPickerMaterials", params);
    }
    public List<MaterialPickerVO> selectPickerChildren(Map<String, Object> params) throws Exception {
        return selectList("MaterialPickerDAO.selectPickerChildren", params);
    }

    public List<MaterialPickerVO> selectPickerByIds(Map<String, Object> params) throws Exception {
        return selectList("MaterialPickerDAO.selectPickerByIds", params);
    }
}
