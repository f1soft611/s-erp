package egovframework.let.system.history.access.service;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import java.util.Arrays;
import java.util.Collections;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

import egovframework.let.system.history.access.domain.model.SystemAccessLogVO;
import egovframework.let.system.history.access.domain.repository.SystemAccessLogDAO;
import egovframework.let.system.history.access.service.impl.SystemAccessLogServiceImpl;

class SystemAccessLogServiceTest {

    private final SystemAccessLogDAO dao = mock(SystemAccessLogDAO.class);
    private final SystemAccessLogServiceImpl service = newService();

    private SystemAccessLogServiceImpl newService() {
        SystemAccessLogServiceImpl impl = new SystemAccessLogServiceImpl();
        ReflectionTestUtils.setField(impl, "systemAccessLogDAO", dao);
        return impl;
    }

    private static String repeat(char c, int n) {
        char[] chars = new char[n];
        Arrays.fill(chars, c);
        return new String(chars);
    }

    private SystemAccessLogVO vo(String eventCd) {
        SystemAccessLogVO vo = new SystemAccessLogVO();
        vo.setTenantId(1L);
        vo.setEventCd(eventCd);
        return vo;
    }

    @Test
    void record_savesTruncatedValues() throws Exception {
        SystemAccessLogVO vo = vo("MENU_OPEN");
        vo.setLoginCode(repeat('a', 150));
        vo.setUserNm(repeat('b', 150));
        vo.setMenuCode(repeat('c', 150));
        vo.setMenuNm(repeat('d', 250));
        vo.setMenuUrl(repeat('e', 350));
        vo.setFailReason(repeat('f', 40));
        vo.setIp(repeat('g', 80));
        vo.setUserAgent(repeat('h', 600));

        service.record(vo);

        ArgumentCaptor<SystemAccessLogVO> captor = ArgumentCaptor.forClass(SystemAccessLogVO.class);
        verify(dao, times(1)).insert(captor.capture());
        SystemAccessLogVO saved = captor.getValue();
        assertThat(saved.getLoginCode()).hasSize(100);
        assertThat(saved.getUserNm()).hasSize(100);
        assertThat(saved.getMenuCode()).hasSize(100);
        assertThat(saved.getMenuNm()).hasSize(200);
        assertThat(saved.getMenuUrl()).hasSize(300);
        assertThat(saved.getFailReason()).hasSize(30);
        assertThat(saved.getIp()).hasSize(64);
        assertThat(saved.getUserAgent()).hasSize(500);
        assertThat(saved.getTenantId()).isEqualTo(1L);
        assertThat(saved.getEventCd()).isEqualTo("MENU_OPEN");
    }

    @Test
    void record_keepsNullFieldsNull() throws Exception {
        service.record(vo("LOGOUT"));
        ArgumentCaptor<SystemAccessLogVO> captor = ArgumentCaptor.forClass(SystemAccessLogVO.class);
        verify(dao).insert(captor.capture());
        assertThat(captor.getValue().getLoginCode()).isNull();
    }

    @Test
    void record_swallowsDaoException() throws Exception {
        doThrow(new IllegalStateException("db down")).when(dao).insert(any(SystemAccessLogVO.class));
        assertThatCode(() -> service.record(vo("LOGIN_OK"))).doesNotThrowAnyException();
        doThrow(new Exception("checked")).when(dao).insert(any(SystemAccessLogVO.class));
        assertThatCode(() -> service.record(vo("LOGIN_OK"))).doesNotThrowAnyException();
        assertThatCode(() -> service.record(null)).doesNotThrowAnyException();
    }

    @Test
    void record_ignoresNullOrUnknownEvent() throws Exception {
        SystemAccessLogVO noTenant = vo("LOGIN_OK");
        noTenant.setTenantId(null);
        service.record(noTenant);
        service.record(vo(null));
        service.record(vo("UNKNOWN"));
        service.record(vo("login_ok"));
        service.record(null);
        verify(dao, never()).insert(any(SystemAccessLogVO.class));
    }

    @Test
    void record_acceptsAllFourEvents() throws Exception {
        for (String e : Collections.unmodifiableList(Arrays.asList("LOGIN_OK", "LOGIN_FAIL", "LOGOUT", "MENU_OPEN"))) {
            service.record(vo(e));
        }
        verify(dao, times(4)).insert(any(SystemAccessLogVO.class));
    }
}
