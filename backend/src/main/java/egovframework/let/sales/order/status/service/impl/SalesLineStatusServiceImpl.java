package egovframework.let.sales.order.status.service.impl;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import egovframework.let.sales.order.status.domain.model.SalesLineStatus;
import egovframework.let.sales.order.status.domain.model.SalesLineStatusFactVO;
import egovframework.let.sales.order.status.domain.repository.SalesLineStatusDAO;
import egovframework.let.sales.order.status.service.SalesLineStatusService;

@Service("salesLineStatusService")
public class SalesLineStatusServiceImpl extends EgovAbstractServiceImpl implements SalesLineStatusService {
    private final SalesLineStatusDAO dao;

    public SalesLineStatusServiceImpl(SalesLineStatusDAO dao) {
        this.dao = dao;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void recalculate(Long tenantId, String userId, Collection<Long> salesOrderIds) throws Exception {
        List<Long> ids = normalize(salesOrderIds);
        if (ids.isEmpty()) {
            return;
        }
        Map<String, Object> scope = new HashMap<String, Object>();
        scope.put("tenantId", tenantId);
        scope.put("salesOrderIds", ids);
        dao.lockOrders(scope);
        List<SalesLineStatusFactVO> facts = dao.selectLineFacts(scope);
        if (facts == null || facts.isEmpty()) {
            return;
        }
        Map<Long, List<String>> statusesByOrder = new LinkedHashMap<Long, List<String>>();
        Map<Long, String> headerByOrder = new LinkedHashMap<Long, String>();
        for (SalesLineStatusFactVO fact : facts) {
            String resolved = SalesLineStatusRule.resolve(fact.getOrderQty(), fact.getShippedQty(),
                    fact.isHasActivePlan(), fact.getStatementedQty(), fact.getClosedQty());
            if (!resolved.equals(fact.getLineStatus())) {
                Map<String, Object> params = new HashMap<String, Object>();
                params.put("tenantId", tenantId);
                params.put("salesOrderDetailId", fact.getSalesOrderDetailId());
                params.put("lineStatus", resolved);
                dao.updateLineStatus(params);
            }
            List<String> statuses = statusesByOrder.get(fact.getSalesOrderId());
            if (statuses == null) {
                statuses = new ArrayList<String>();
                statusesByOrder.put(fact.getSalesOrderId(), statuses);
            }
            statuses.add(resolved);
            headerByOrder.put(fact.getSalesOrderId(), fact.getHeaderStatus());
        }
        for (Map.Entry<Long, List<String>> entry : statusesByOrder.entrySet()) {
            String current = headerByOrder.get(entry.getKey());
            if (!SalesLineStatus.HEADER_REGISTERED.equals(current)
                    && !SalesLineStatus.HEADER_SHIPPED.equals(current)) {
                continue;
            }
            String derived = SalesLineStatusRule.deriveHeader(entry.getValue());
            if (derived != null && !derived.equals(current)) {
                Map<String, Object> params = new HashMap<String, Object>();
                params.put("tenantId", tenantId);
                params.put("salesOrderId", entry.getKey());
                params.put("status", derived);
                params.put("userId", userId);
                dao.updateHeaderStatus(params);
            }
        }
    }

    private List<Long> normalize(Collection<Long> salesOrderIds) {
        if (salesOrderIds == null) {
            return new ArrayList<Long>();
        }
        TreeSet<Long> unique = new TreeSet<Long>();
        for (Long id : salesOrderIds) {
            if (id != null) {
                unique.add(id);
            }
        }
        return new ArrayList<Long>(unique);
    }
}
