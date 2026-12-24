package egovframework.let.dashboard.service;

import egovframework.com.cmm.LoginVO;
import egovframework.let.dashboard.domain.model.DashboardWidgetListVO;

public interface DashboardWidgetService {
    DashboardWidgetListVO list(LoginVO user) throws Exception;
    DashboardWidgetListVO save(LoginVO user, DashboardWidgetListVO request) throws Exception;
}
