package egovframework.let.dashboard.service.impl;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.dashboard.domain.model.DashboardWidgetListVO;
import egovframework.let.dashboard.domain.model.DashboardWidgetVO;
import egovframework.let.dashboard.domain.repository.DashboardWidgetDAO;
import egovframework.let.dashboard.service.DashboardWidgetService;

/** 위젯 목록은 화면이 관리하므로 서버는 키 형식과 좌표 범위만 확인한다. */
@Service("dashboardWidgetService")
public class DashboardWidgetServiceImpl implements DashboardWidgetService {
    private static final Pattern KEY = Pattern.compile("[a-z]+(\\.[a-z]+(-[a-z]+)*)+");
    private final DashboardWidgetDAO dao;

    public DashboardWidgetServiceImpl(DashboardWidgetDAO dao) {
        this.dao = dao;
    }

    @Override
    @Transactional(readOnly = true)
    public DashboardWidgetListVO list(LoginVO user) throws Exception {
        long userId = userId(user);
        return new DashboardWidgetListVO(dao.selectWidgets(user.getTenantId(), userId));
    }

    @Override
    @Transactional
    public DashboardWidgetListVO save(LoginVO user, DashboardWidgetListVO request) throws Exception {
        long userId = userId(user);
        List<DashboardWidgetVO> widgets = validate(request);
        dao.deleteWidgets(user.getTenantId(), userId);
        for (DashboardWidgetVO widget : widgets) {
            dao.insertWidget(user.getTenantId(), userId, widget);
        }
        return new DashboardWidgetListVO(dao.selectWidgets(user.getTenantId(), userId));
    }

    private List<DashboardWidgetVO> validate(DashboardWidgetListVO request) {
        if (request == null || request.getWidgets() == null || request.getWidgets().size() > 100) {
            throw invalid();
        }
        Set<String> keys = new HashSet<>();
        for (DashboardWidgetVO widget : request.getWidgets()) {
            if (widget == null || widget.getKey() == null || widget.getKey().length() > 60
                    || !KEY.matcher(widget.getKey()).matches() || !keys.add(widget.getKey())
                    || !within(widget.getX(), 2) || !within(widget.getY(), 199)
                    || widget.getEnabled() == null) {
                throw invalid();
            }
        }
        return request.getWidgets();
    }

    private boolean within(Integer value, int max) {
        return value != null && value >= 0 && value <= max;
    }

    private ResponseStatusException invalid() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "위젯 설정 값이 올바르지 않습니다.");
    }

    private long userId(LoginVO user) {
        if (user != null && user.getTenantId() != null && user.getTenantId() > 0
                && StringUtils.hasText(user.getUniqId())) {
            try {
                long userId = Long.parseLong(user.getUniqId().trim());
                if (userId > 0) {
                    return userId;
                }
            } catch (NumberFormatException exception) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다.", exception);
            }
        }
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다.");
    }
}
