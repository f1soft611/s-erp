package egovframework.let.co.master.customer.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Collections;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.co.master.customer.domain.model.CustomerPickerKind1VO;
import egovframework.let.co.master.customer.domain.model.CustomerPickerVO;
import egovframework.let.co.master.customer.service.CustomerPickerService;

/** 거래처 선택 도움창 API는 메뉴 권한 없는 일반 사용자도 조회할 수 있고 테넌트는 로그인에서 정한다. */
class CustomerPickerApiControllerTest {

    private static LoginVO normalUser() {
        LoginVO user = new LoginVO();
        user.setTenantId(1L);
        user.setId("hong.gd");
        user.setRoleCode("TENANT_USER");
        return user;
    }

    @Test
    void aNormalUserCanListAndTheTenantComesFromTheLogin() throws Exception {
        CustomerPickerService service = mock(CustomerPickerService.class);
        List<CustomerPickerVO> rows = Collections.singletonList(new CustomerPickerVO());
        when(service.listCustomers(1L, "소프트", 6L, null)).thenReturn(rows);
        CustomerPickerApiController controller = new CustomerPickerApiController(new ResultVoHelper(), service);

        ResultVO response = controller.listPickerCustomers("소프트", 6L, null, normalUser());

        assertEquals(rows, response.getResult().get("resultList"));
        verify(service).listCustomers(1L, "소프트", 6L, null);
    }

    @Test
    void passesTheSystemCodeThrough() throws Exception {
        CustomerPickerService service = mock(CustomerPickerService.class);
        CustomerPickerApiController controller = new CustomerPickerApiController(new ResultVoHelper(), service);

        controller.listPickerCustomers(null, null, "PURCHASE", normalUser());

        verify(service).listCustomers(1L, null, null, "PURCHASE");
    }

    @Test
    void listsTheKind1Options() throws Exception {
        CustomerPickerService service = mock(CustomerPickerService.class);
        List<CustomerPickerKind1VO> options = Collections.singletonList(new CustomerPickerKind1VO());
        when(service.listKind1Options(1L)).thenReturn(options);
        CustomerPickerApiController controller = new CustomerPickerApiController(new ResultVoHelper(), service);

        ResultVO response = controller.listPickerClassifications(normalUser());

        assertEquals(options, response.getResult().get("resultList"));
    }

    @Test
    void invalidInputBecomesA400WithTheMessage() {
        CustomerPickerApiController controller =
                new CustomerPickerApiController(new ResultVoHelper(), mock(CustomerPickerService.class));

        ResponseEntity<ResultVO> response =
                controller.handleInputError(new IllegalArgumentException("알 수 없는 분류1 시스템 코드입니다."));

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals("알 수 없는 분류1 시스템 코드입니다.", response.getBody().getResult().get("message"));
    }
}
