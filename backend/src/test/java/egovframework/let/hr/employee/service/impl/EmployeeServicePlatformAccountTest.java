package egovframework.let.hr.employee.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Collections;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.hr.employee.domain.model.EmployeeSaveRequestVO;
import egovframework.let.hr.employee.domain.model.EmployeeVO;
import egovframework.let.hr.employee.domain.repository.EmployeeDAO;

/** 플랫폼 관리자 계정의 사원 정보는 플랫폼 관리자만 바꾼다. 조회는 막지 않는다. */
class EmployeeServicePlatformAccountTest {

    private final EmployeeDAO dao = mock(EmployeeDAO.class);
    private EmployeeServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        service = new EmployeeServiceImpl(dao, null, null, null, mock(SystemChangeHistoryService.class));
        EmployeeVO target = new EmployeeVO();
        target.setUserId(9L);
        target.setLoginId(5L);
        when(dao.selectEmployeeById(anyMap())).thenReturn(target);
        when(dao.isPlatformAdminAccount(anyMap())).thenReturn(true);
    }

    @AfterEach
    void signOut() {
        SecurityContextHolder.clearContext();
    }

    private Throwable updateAs(String roleCode) {
        LoginVO user = new LoginVO();
        user.setRoleCode(roleCode);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, "", Collections.emptyList()));
        return catchThrowable(() -> service.updateEmployee(1L, 2L, 9L, new EmployeeSaveRequestVO()));
    }

    @Test
    void companyAdminCannotChangeIt() throws Exception {
        Throwable thrown = updateAs("ADMIN");

        assertThat(thrown).isInstanceOf(ResponseStatusException.class);
        assertThat(((ResponseStatusException) thrown).getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
        verify(dao, never()).updateEmployee(any());
    }

    @Test
    void platformAdminIsNotStopped() {
        Throwable thrown = updateAs("PLATFORM_ADMIN");

        assertThat(thrown).isNotInstanceOf(ResponseStatusException.class);
    }
}
