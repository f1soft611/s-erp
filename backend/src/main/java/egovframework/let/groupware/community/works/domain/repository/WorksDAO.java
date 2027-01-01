package egovframework.let.groupware.community.works.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

/** 방의 사용자·부서 항목이 쓰는 이름 조회. */
@Repository("worksDAO")
public class WorksDAO extends EgovAbstractMapper {

    public List<Map<String, Object>> selectUserNames(Map<String, Object> params) throws Exception {
        return selectList("WorksDAO.selectUserNames", params);
    }

    public List<Map<String, Object>> selectDepartmentNames(Map<String, Object> params) throws Exception {
        return selectList("WorksDAO.selectDepartmentNames", params);
    }

    public List<Map<String, Object>> selectImportUsers(Map<String, Object> params) throws Exception {
        return selectList("WorksDAO.selectImportUsers", params);
    }

    public List<Map<String, Object>> selectImportDepartments(Map<String, Object> params) throws Exception {
        return selectList("WorksDAO.selectImportDepartments", params);
    }
}
