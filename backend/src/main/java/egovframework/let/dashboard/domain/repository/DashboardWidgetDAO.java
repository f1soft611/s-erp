package egovframework.let.dashboard.domain.repository;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.dashboard.domain.model.DashboardWidgetVO;

@Repository("dashboardWidgetDAO")
public class DashboardWidgetDAO extends EgovAbstractMapper {

    public List<DashboardWidgetVO> selectWidgets(Long tenantId, Long userId) {
        return selectList("DashboardWidgetDAO.selectWidgets", owner(tenantId, userId));
    }

    public void deleteWidgets(Long tenantId, Long userId) {
        delete("DashboardWidgetDAO.deleteWidgets", owner(tenantId, userId));
    }

    public void insertWidget(Long tenantId, Long userId, DashboardWidgetVO widget) {
        Map<String, Object> params = owner(tenantId, userId);
        params.put("key", widget.getKey());
        params.put("x", widget.getX());
        params.put("y", widget.getY());
        params.put("enabledYn", widget.getEnabled() ? "Y" : "N");
        insert("DashboardWidgetDAO.insertWidget", params);
    }

    private Map<String, Object> owner(Long tenantId, Long userId) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("userId", userId);
        return params;
    }
}
