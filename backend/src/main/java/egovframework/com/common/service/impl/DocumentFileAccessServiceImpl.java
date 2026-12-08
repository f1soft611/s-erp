package egovframework.com.common.service.impl;

import java.util.HashMap;
import java.util.Map;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.common.service.DocumentFileAccessService;
import egovframework.let.sales.order.create.domain.model.SalesOrderVO;
import egovframework.let.sales.order.create.domain.repository.SalesOrderDAO;

@Service("documentFileAccessService")
public class DocumentFileAccessServiceImpl extends EgovAbstractServiceImpl implements DocumentFileAccessService {

    private static final String SALES_ORDER = "SALES_ORDER";
    /** SalesOrderServiceImpl.EDITABLE_STATUS 와 같은 수정 가능 상태. */
    private static final String SALES_ORDER_EDITABLE_STATUS = "수주등록";

    private final SalesOrderDAO salesOrderDAO;

    @Autowired
    public DocumentFileAccessServiceImpl(SalesOrderDAO salesOrderDAO) {
        this.salesOrderDAO = salesOrderDAO;
    }

    @Override
    public void requireFileAccess(Long tenantId, String ownerType, Long ownerId, boolean write) throws Exception {
        if (ownerType == null || !SALES_ORDER.equals(ownerType.trim().toUpperCase())) {
            return;
        }
        if (tenantId == null || ownerId == null || ownerId < 1L) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "수주를 찾을 수 없습니다.");
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("salesOrderId", ownerId);
        SalesOrderVO order = salesOrderDAO.selectOrder(params);
        if (order == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "수주를 찾을 수 없습니다.");
        }
        if (write && !SALES_ORDER_EDITABLE_STATUS.equals(order.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "수주등록 상태의 수주만 첨부파일을 추가/삭제할 수 있습니다.");
        }
    }
}
