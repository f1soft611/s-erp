package egovframework.let.co.master.customer.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.co.master.customer.domain.model.CustomerInfoVO;
import egovframework.let.co.master.customer.domain.model.CustomerPickerKind1VO;
import egovframework.let.co.master.customer.domain.model.CustomerPickerVO;

@Repository("customerInfoDAO")
public class CustomerInfoDAO extends EgovAbstractMapper {

    public List<CustomerInfoVO> selectCustomerList(Long tenantId) throws Exception {
        Map<String, Object> params = new java.util.HashMap<>();
        params.put("tenantId", tenantId);
        return selectCustomerList(params);
    }

    public List<CustomerInfoVO> selectCustomerList(Map<String, Object> params) throws Exception {
        return selectList("CustomerInfoDAO.selectCustomerList", params);
    }

    public CustomerInfoVO selectCustomerById(Map<String, Object> params) throws Exception {
        return selectOne("CustomerInfoDAO.selectCustomerById", params);
    }

    public Long selectCustomerIdByCode(Map<String, Object> params) throws Exception {
        return selectOne("CustomerInfoDAO.selectCustomerIdByCode", params);
    }

    public Long selectCustomerIdByName(Map<String, Object> params) throws Exception {
        return selectOne("CustomerInfoDAO.selectCustomerIdByName", params);
    }

    public Long selectCustomerIdByBusinessNo(Map<String, Object> params) throws Exception {
        return selectOne("CustomerInfoDAO.selectCustomerIdByBusinessNo", params);
    }

    public List<Long> selectCustomerIdsByKind1(Map<String, Object> params) throws Exception {
        return selectList("CustomerInfoDAO.selectCustomerIdsByKind1", params);
    }

    public String selectHeadquartersCustomerName(Long tenantId) throws Exception {
        return selectOne("CustomerInfoDAO.selectHeadquartersCustomerName", tenantId);
    }

    public String selectLoginCodeByUserId(Map<String, Object> params) throws Exception {
        return selectOne("CustomerInfoDAO.selectLoginCodeByUserId", params);
    }

    public Long selectUserIdInTenant(Map<String, Object> params) throws Exception {
        return selectOne("CustomerInfoDAO.selectUserIdInTenant", params);
    }

    public int updateHeadquartersFields(Map<String, Object> params) throws Exception {
        return update("CustomerInfoDAO.updateHeadquartersFields", params);
    }

    public List<CustomerPickerVO> selectCustomerPickerList(Map<String, Object> params) throws Exception {
        return selectList("CustomerInfoDAO.selectCustomerPickerList", params);
    }

    public List<CustomerPickerKind1VO> selectCustomerPickerKind1Options(Long tenantId) throws Exception {
        return selectList("CustomerInfoDAO.selectCustomerPickerKind1Options", tenantId);
    }

    public Long insertCustomer(Map<String, Object> params) throws Exception {
        return selectOne("CustomerInfoDAO.insertCustomer", params);
    }

    public int updateCustomer(Map<String, Object> params) throws Exception {
        return update("CustomerInfoDAO.updateCustomer", params);
    }
}
