package egovframework.let.system.history.access.service;

import java.util.List;

import egovframework.com.cmm.LoginVO;
import egovframework.let.system.history.access.domain.model.SystemAccessLogRowVO;
import egovframework.let.system.history.access.domain.model.SystemAccessLogSearchVO;
import egovframework.let.system.history.access.domain.model.SystemAccessLogVO;

/**
 * 시스템 접속 이력 서비스
 * @author S-ERP
 * @since 2026.11.30
 * @version 1.0
 */
public interface SystemAccessLogService {

    /** 조회 결과 한 페이지와 전체 건수 */
    class AccessLogPage {
        private final List<SystemAccessLogRowVO> items;
        private final long total;

        public AccessLogPage(List<SystemAccessLogRowVO> items, long total) {
            this.items = items;
            this.total = total;
        }

        public List<SystemAccessLogRowVO> getItems() { return items; }
        public long getTotal() { return total; }
    }

    /** 접속 이력을 기록한다. 어떤 예외도 호출자에게 던지지 않는다. */
    void record(SystemAccessLogVO vo);

    /**
     * 메뉴 진입을 기록한다. 메뉴 이름은 DB(tb_menu)에서 조회하며, URL 이 비었거나 300자 초과이거나
     * 해당 메뉴가 없으면 기록하지 않고 false 를 반환한다. 어떤 예외도 던지지 않는다.
     */
    boolean recordMenuOpen(LoginVO user, String menuUrl, String ip, String userAgent);

    /** 접속 이력을 기간·이벤트·검색어 조건으로 조회한다(최신순). 권한·입력 검증은 호출자가 끝낸 상태여야 한다. */
    AccessLogPage search(SystemAccessLogSearchVO search) throws Exception;
}
