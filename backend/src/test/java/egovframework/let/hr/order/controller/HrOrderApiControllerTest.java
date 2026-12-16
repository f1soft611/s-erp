package egovframework.let.hr.order.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.hr.order.domain.model.HrOrderProcessRequestVO;
import egovframework.let.hr.order.domain.model.HrOrderProcessResultVO;
import egovframework.let.hr.order.service.HrOrderService;
import egovframework.let.system.protection.MenuPermissionGuard;

class HrOrderApiControllerTest {

    private static final String MENU_PATH = "/hr/info/order-manage";

    private static LoginVO user(String roleCode) {
        LoginVO user = new LoginVO();
        user.setTenantId(1L);
        user.setId("admin");
        user.setUniqId("9");
        user.setRoleCode(roleCode);
        return user;
    }

    private static HrOrderApiController controller(HrOrderService service, MenuPermissionGuard permissionGuard) {
        return new HrOrderApiController(new ResultVoHelper(), service, permissionGuard);
    }

    @Test
    void anAdministratorProcessesAnOrderWithTheTenantAndUserFromTheLogin() throws Exception {
        HrOrderService service = mock(HrOrderService.class);
        HrOrderProcessRequestVO payload = new HrOrderProcessRequestVO();
        HrOrderProcessResultVO result = new HrOrderProcessResultVO();
        when(service.process(1L, 9L, payload)).thenReturn(result);

        ResponseEntity<ResultVO> response = controller(service, mock(MenuPermissionGuard.class))
                .process(payload, user("PLATFORM_ADMIN"));

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(result, response.getBody().getResult().get("item"));
    }

    @Test
    void aNormalUserIsRefusedToProcessRegardlessOfMenuPermission() throws Exception {
        HrOrderService service = mock(HrOrderService.class);
        HrOrderApiController controller = controller(service, mock(MenuPermissionGuard.class));
        LoginVO normal = user("TENANT_USER");

        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> controller.process(new HrOrderProcessRequestVO(), normal)).getStatus());
        verify(service, never()).process(any(), any(), any());
    }

    @Test
    void aNormalUserWithoutMenuReadPermissionIsRefusedOnLookups() throws Exception {
        HrOrderService service = mock(HrOrderService.class);
        MenuPermissionGuard permissionGuard = mock(MenuPermissionGuard.class);
        HrOrderApiController controller = controller(service, permissionGuard);
        LoginVO normal = user("TENANT_USER");
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN))
                .when(permissionGuard).require(normal, MENU_PATH, MenuPermissionGuard.Action.READ);

        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> controller.listHistory(null, null, null, null, null, normal)).getStatus());
        assertEquals(HttpStatus.FORBIDDEN, assertThrows(ResponseStatusException.class,
                () -> controller.listTypes(normal)).getStatus());
        verify(service, never()).listHistory(any(), anyString(), anyString(), anyString(), anyString(), anyString());
    }

    @Test
    void aNormalUserWithMenuReadPermissionCanLookUpTypesAndHistory() throws Exception {
        HrOrderService service = mock(HrOrderService.class);
        MenuPermissionGuard permissionGuard = mock(MenuPermissionGuard.class);
        HrOrderApiController controller = controller(service, permissionGuard);
        LoginVO normal = user("TENANT_USER");
        java.util.List<egovframework.let.hr.order.domain.model.HrOrderTypeVO> types =
                java.util.Collections.singletonList(new egovframework.let.hr.order.domain.model.HrOrderTypeVO());
        java.util.List<egovframework.let.hr.order.domain.model.HrOrderHistoryVO> history =
                java.util.Collections.singletonList(new egovframework.let.hr.order.domain.model.HrOrderHistoryVO());
        when(service.listTypes()).thenReturn(types);
        when(service.listHistory(1L, null, null, null, null, null)).thenReturn(history);

        ResultVO typesResponse = controller.listTypes(normal);
        ResultVO historyResponse = controller.listHistory(null, null, null, null, null, normal);

        verify(permissionGuard, org.mockito.Mockito.times(2))
                .require(normal, MENU_PATH, MenuPermissionGuard.Action.READ);
        assertEquals(types, typesResponse.getResult().get("resultList"));
        assertEquals(history, historyResponse.getResult().get("resultList"));
    }

    @Test
    void inputErrorsBecomeBadRequestWithTheMessage() {
        ResponseEntity<ResultVO> response = controller(mock(HrOrderService.class), mock(MenuPermissionGuard.class))
                .handleInputError(new IllegalArgumentException("홍길동: 현재와 같은 부서입니다."));

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    }
}
