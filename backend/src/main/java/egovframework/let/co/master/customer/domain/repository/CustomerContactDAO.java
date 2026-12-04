package egovframework.let.co.master.customer.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.co.master.customer.domain.model.CustomerContactVO;

@Repository("customerContactDAO")
public class CustomerContactDAO extends EgovAbstractMapper {

    public List<CustomerContactVO> selectContactList(Map<String, Object> params) throws Exception {
        return selectList("CustomerContactDAO.selectContactList", params);
    }

    public CustomerContactVO selectContactById(Map<String, Object> params) throws Exception {
        return selectOne("CustomerContactDAO.selectContactById", params);
    }

    public Long insertContact(Map<String, Object> params) throws Exception {
        return selectOne("CustomerContactDAO.insertContact", params);
    }

    public int updateContact(Map<String, Object> params) throws Exception {
        return update("CustomerContactDAO.updateContact", params);
    }

    public int deleteContact(Map<String, Object> params) throws Exception {
        return delete("CustomerContactDAO.deleteContact", params);
    }
}
