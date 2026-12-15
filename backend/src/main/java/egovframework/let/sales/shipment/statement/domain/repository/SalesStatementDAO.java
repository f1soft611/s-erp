package egovframework.let.sales.shipment.statement.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

@Repository("salesStatementDAO")
public class SalesStatementDAO extends EgovAbstractMapper {
    public Long lockDelivery(Map<String, Object> params) throws Exception {
        return selectOne("SalesStatementDAO.lockDelivery", params);
    }

    public List<Map<String, Object>> lockDeliveryDetails(Map<String, Object> params) throws Exception {
        return selectList("SalesStatementDAO.lockDeliveryDetails", params);
    }

    public List<Long> selectAvailableDetailIdsByDelivery(Map<String, Object> params) throws Exception {
        return selectList("SalesStatementDAO.selectAvailableDetailIdsByDelivery", params);
    }

    public boolean existsActiveLine(Map<String, Object> params) throws Exception {
        return Boolean.TRUE.equals(selectOne("SalesStatementDAO.existsActiveLine", params));
    }

    public boolean existsActive(Map<String, Object> params) throws Exception {
        return Boolean.TRUE.equals(selectOne("SalesStatementDAO.existsActive", params));
    }

    public Long insertHeader(Map<String, Object> params) throws Exception {
        return selectOne("SalesStatementDAO.insertHeader", params);
    }

    public int insertDetails(Map<String, Object> params) throws Exception {
        return insert("SalesStatementDAO.insertDetails", params);
    }

    public List<Map<String, Object>> selectStatementsByDelivery(Map<String, Object> params) throws Exception {
        return selectList("SalesStatementDAO.selectStatementsByDelivery", params);
    }

    public int clearSourceDetailLinks(Map<String, Object> params) throws Exception {
        return update("SalesStatementDAO.clearSourceDetailLinks", params);
    }

    public Map<String, Object> selectHeader(Map<String, Object> params) throws Exception {
        return selectOne("SalesStatementDAO.selectHeader", params);
    }

    public List<Map<String, Object>> selectDetails(Map<String, Object> params) throws Exception {
        return selectList("SalesStatementDAO.selectDetails", params);
    }

    public List<Map<String, Object>> selectSources(Map<String, Object> params) throws Exception {
        return selectList("SalesStatementDAO.selectSources", params);
    }

    public List<Map<String, Object>> selectStatus(Map<String, Object> params) throws Exception {
        return selectList("SalesStatementDAO.selectStatus", params);
    }

    public int updateHeader(Map<String, Object> params) throws Exception {
        return update("SalesStatementDAO.updateHeader", params);
    }

    public int deleteHeader(Map<String, Object> params) throws Exception {
        return update("SalesStatementDAO.deleteHeader", params);
    }

    /** 명세서에 걸린 출하 상세가 속한 수주 ID(연결을 끊기 전에 조회한다). */
    public List<Long> lockDeliveryDetailsByStatement(Map<String, Object> params) throws Exception {
        return selectList("SalesStatementDAO.lockDeliveryDetailsByStatement", params);
    }

    public int countClosedDetailsByStatement(Map<String, Object> params) throws Exception {
        Integer count = selectOne("SalesStatementDAO.countClosedDetailsByStatement", params);
        return count == null ? 0 : count;
    }

    public List<Long> selectOrderIdsByStatement(Map<String, Object> params) throws Exception {
        return selectList("SalesStatementDAO.selectOrderIdsByStatement", params);
    }
}
