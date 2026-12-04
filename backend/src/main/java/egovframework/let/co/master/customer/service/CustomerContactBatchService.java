package egovframework.let.co.master.customer.service;

import egovframework.let.co.master.customer.domain.model.CustomerContactBatchSaveRequestVO;
import egovframework.let.co.master.customer.domain.model.CustomerContactBatchSaveResultVO;

public interface CustomerContactBatchService {

    CustomerContactBatchSaveResultVO saveBatch(
            Long tenantId, Long currentUserId, Long customerId,
            CustomerContactBatchSaveRequestVO payload) throws Exception;
}
