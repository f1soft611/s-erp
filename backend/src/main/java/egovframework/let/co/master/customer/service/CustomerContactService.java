package egovframework.let.co.master.customer.service;

import java.util.List;

import egovframework.let.co.master.customer.domain.model.CustomerContactSaveRequestVO;
import egovframework.let.co.master.customer.domain.model.CustomerContactVO;

public interface CustomerContactService {

    List<CustomerContactVO> listContacts(Long tenantId, Long customerId) throws Exception;

    CustomerContactVO createContact(
            Long tenantId, Long currentUserId, Long customerId,
            CustomerContactSaveRequestVO payload) throws Exception;

    CustomerContactVO updateContact(
            Long tenantId, Long currentUserId, Long customerId, Long contactId,
            CustomerContactSaveRequestVO payload) throws Exception;

    void deleteContact(Long tenantId, Long customerId, Long contactId) throws Exception;
}
