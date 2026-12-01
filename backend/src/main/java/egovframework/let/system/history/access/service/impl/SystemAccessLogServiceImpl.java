package egovframework.let.system.history.access.service.impl;

import java.time.ZoneId;
import java.util.Collections;
import java.util.Date;

import javax.annotation.Resource;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import egovframework.com.cmm.LoginVO;
import egovframework.let.system.history.access.domain.model.SystemAccessLogRowVO;
import egovframework.let.system.history.access.domain.model.SystemAccessLogSearchVO;
import egovframework.let.system.history.access.domain.model.SystemAccessLogVO;
import egovframework.let.system.history.access.domain.model.SystemAccessMenuVO;
import egovframework.let.system.history.access.domain.repository.SystemAccessLogDAO;
import egovframework.let.system.history.access.service.SystemAccessLogService;

/**
 * 시스템 접속 이력 서비스 구현. 기록 실패가 로그인·메뉴 진입 흐름을 막지 않도록 모든 예외를 삼킨다.
 * @author S-ERP
 * @since 2026.11.30
 * @version 1.0
 */
@Service("systemAccessLogService")
public class SystemAccessLogServiceImpl implements SystemAccessLogService {

    private static final Logger LOGGER = LoggerFactory.getLogger(SystemAccessLogServiceImpl.class);

    private static final int DEFAULT_SIZE = 20;
    private static final int MAX_SIZE = 100;
    private static final int MAX_MENU_URL_LENGTH = 300;

    @Resource(name = "systemAccessLogDAO")
    private SystemAccessLogDAO systemAccessLogDAO;

    @Override
    public void record(SystemAccessLogVO vo) {
        try {
            if (vo == null || vo.getTenantId() == null || !isKnownEvent(vo.getEventCd())) {
                return;
            }
            SystemAccessLogVO row = new SystemAccessLogVO();
            row.setTenantId(vo.getTenantId());
            row.setEventCd(vo.getEventCd());
            row.setLoginAccountId(vo.getLoginAccountId());
            row.setLoginCode(truncate(vo.getLoginCode(), 100));
            row.setUserNm(truncate(vo.getUserNm(), 100));
            row.setMenuCode(truncate(vo.getMenuCode(), 100));
            row.setMenuNm(truncate(vo.getMenuNm(), 200));
            row.setMenuUrl(truncate(vo.getMenuUrl(), 300));
            row.setFailReason(truncate(vo.getFailReason(), 30));
            row.setIp(truncate(vo.getIp(), 64));
            row.setUserAgent(truncate(vo.getUserAgent(), 500));
            systemAccessLogDAO.insert(row);
        } catch (Exception e) {
            // 입력 내용(DB 메시지의 실패 행 상세 포함)은 로그에 남기지 않고 예외 종류만 남긴다.
            LOGGER.warn("접속 이력 기록 실패: {}", e.getClass().getSimpleName());
        }
    }

    @Override
    public boolean recordMenuOpen(LoginVO user, String menuUrl, String ip, String userAgent) {
        try {
            if (user == null || user.getTenantId() == null || menuUrl == null) {
                return false;
            }
            String url = menuUrl.trim();
            if (url.isEmpty() || url.length() > MAX_MENU_URL_LENGTH) {
                return false;
            }
            SystemAccessMenuVO menu = systemAccessLogDAO.selectMenuByUrl(user.getTenantId(), url);
            if (menu == null) {
                return false;
            }
            SystemAccessLogVO vo = new SystemAccessLogVO();
            vo.setTenantId(user.getTenantId());
            vo.setEventCd("MENU_OPEN");
            // LoginVO 에는 Long 계정 ID 가 없어 loginAccountId 는 비워 둔다.
            vo.setLoginCode(user.getId());
            vo.setUserNm(user.getName());
            vo.setMenuCode(menu.getMenuCode());
            vo.setMenuNm(menu.getMenuNm());
            vo.setMenuUrl(menu.getMenuUrl());
            vo.setIp(ip);
            vo.setUserAgent(userAgent);
            record(vo);
            return true;
        } catch (Exception e) {
            LOGGER.warn("메뉴 진입 기록 실패: {}", e.getClass().getSimpleName());
            return false;
        }
    }

    @Override
    public AccessLogPage search(SystemAccessLogSearchVO search) throws Exception {
        if (search.getTenantId() == null) {
            throw new IllegalArgumentException("tenantId is required");
        }
        ZoneId zone = ZoneId.systemDefault();
        SystemAccessLogSearchVO query = new SystemAccessLogSearchVO();
        query.setTenantId(search.getTenantId());
        query.setFrom(search.getFrom());
        query.setTo(search.getTo());
        query.setEventCd(search.getEventCd());
        query.setKeyword(search.getKeyword());
        query.setPage(search.getPage() < 1 ? 1 : search.getPage());
        query.setSize(search.getSize() < 1 ? DEFAULT_SIZE : Math.min(search.getSize(), MAX_SIZE));
        query.setFromAt(Date.from(search.getFrom().atStartOfDay(zone).toInstant()));
        // 종료일은 그날 끝까지 포함하므로 다음 날 0시 미만으로 조회한다.
        query.setToBeforeAt(Date.from(search.getTo().plusDays(1).atStartOfDay(zone).toInstant()));
        query.setKeywordLike(escapeLike(search.getKeyword()));
        long offset = ((long) query.getPage() - 1L) * query.getSize();
        query.setOffset((int) Math.min(offset, (long) Integer.MAX_VALUE));

        long total = systemAccessLogDAO.selectCount(query);
        if (total == 0L) {
            return new AccessLogPage(Collections.<SystemAccessLogRowVO>emptyList(), 0L);
        }
        return new AccessLogPage(systemAccessLogDAO.selectList(query), total);
    }

    /** LIKE 와일드카드(%, _)와 이스케이프 문자(\)를 문자 그대로 비교하도록 이스케이프한다. */
    private static String escapeLike(String keyword) {
        if (keyword == null || keyword.trim().isEmpty()) {
            return null;
        }
        return keyword.trim().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private static boolean isKnownEvent(String eventCd) {
        return "LOGIN_OK".equals(eventCd) || "LOGIN_FAIL".equals(eventCd) || "LOGOUT".equals(eventCd)
                || "MENU_OPEN".equals(eventCd);
    }

    private static String truncate(String value, int max) {
        if (value == null || value.length() <= max) {
            return value;
        }
        return value.substring(0, max);
    }
}
