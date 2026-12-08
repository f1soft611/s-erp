package egovframework.let.system.policies.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.databind.ObjectMapper;

import egovframework.let.system.policies.domain.model.SystemPolicySaveRequestVO;
import egovframework.let.system.policies.domain.model.SystemPolicyVO;
import egovframework.let.system.policies.domain.repository.SystemPolicyDAO;
import egovframework.let.system.policies.service.impl.SystemPolicyServiceImpl;

/**
 * WMS 사용 여부(WAREHOUSE_MANAGE_LOCATION) 조회와 해제 제한.
 * 사양서 docs/spec/20261204/20261204_014_창고Location_품목기본위치_상세사양서.md 5절
 */
class SystemPolicyWarehouseLocationTest {

    private static final Long TENANT = 1L;
    private static final Long ACTOR = 42L;
    private static final String CODE = "WAREHOUSE_MANAGE_LOCATION";

    private final ObjectMapper objectMapper = new ObjectMapper();
    private SystemPolicyDAO dao;
    private SystemPolicyServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        dao = mock(SystemPolicyDAO.class);
        service = new SystemPolicyServiceImpl(dao);
        when(dao.updatePolicy(anyMap())).thenReturn(1);
        when(dao.deletePolicy(anyMap())).thenReturn(1);
    }

    @Test
    void enabledOnlyWhenThePolicyValueIsTrue() throws Exception {
        when(dao.selectPolicyValueByCode(anyMap())).thenReturn(null);
        assertThat(service.isWarehouseLocationEnabled(TENANT)).isFalse();

        when(dao.selectPolicyValueByCode(anyMap())).thenReturn("false");
        assertThat(service.isWarehouseLocationEnabled(TENANT)).isFalse();

        when(dao.selectPolicyValueByCode(anyMap())).thenReturn("\"Y\"");
        assertThat(service.isWarehouseLocationEnabled(TENANT)).isFalse();

        when(dao.selectPolicyValueByCode(anyMap())).thenReturn("not-json");
        assertThat(service.isWarehouseLocationEnabled(TENANT)).isFalse();

        when(dao.selectPolicyValueByCode(anyMap())).thenReturn("true");
        assertThat(service.isWarehouseLocationEnabled(TENANT)).isTrue();
        verify(dao, org.mockito.Mockito.atLeastOnce()).selectPolicyValueByCode(
                argThat(p -> p != null && CODE.equals(p.get("policyCode")) && TENANT.equals(p.get("tenantId"))));
    }

    @Test
    void turningWmsOffIsRejectedWhileLocationStockExists() throws Exception {
        when(dao.selectPolicyByIdForUpdate(anyMap())).thenReturn(stored("true", 1));
        when(dao.existsLocationStock(TENANT)).thenReturn(true);

        assertThatThrownBy(() -> service.updatePolicy(TENANT, ACTOR, 9L, request(false, 1)))
                .isInstanceOfSatisfying(ResponseStatusException.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(ex.getReason()).contains("WMS 사용을 해제할 수 없습니다");
                });
        verify(dao, never()).updatePolicy(anyMap());
        verify(dao, never()).insertPolicyHistory(anyMap());
    }

    @Test
    void turningWmsOffIsAllowedWhenNoLocationStockRemains() throws Exception {
        when(dao.selectPolicyByIdForUpdate(anyMap())).thenReturn(stored("true", 1));
        when(dao.selectPolicyById(anyMap())).thenReturn(stored("false", 2));
        when(dao.existsLocationStock(TENANT)).thenReturn(false);

        service.updatePolicy(TENANT, ACTOR, 9L, request(false, 1));

        verify(dao).existsLocationStock(TENANT);
        verify(dao).updatePolicy(argThat(p -> "false".equals(p.get("valueJson"))));
    }

    @Test
    void turningWmsOnOrKeepingItOnNeverChecksStock() throws Exception {
        when(dao.selectPolicyByIdForUpdate(anyMap())).thenReturn(stored("false", 1));
        when(dao.selectPolicyById(anyMap())).thenReturn(stored("true", 2));
        service.updatePolicy(TENANT, ACTOR, 9L, request(true, 1));

        when(dao.selectPolicyByIdForUpdate(anyMap())).thenReturn(stored("true", 2));
        when(dao.selectPolicyById(anyMap())).thenReturn(stored("true", 3));
        service.updatePolicy(TENANT, ACTOR, 9L, request(true, 2));

        verify(dao, never()).existsLocationStock(anyLong());
    }

    @Test
    void deletingAnEnabledWmsPolicyFollowsTheSameRule() throws Exception {
        when(dao.selectPolicyByIdForUpdate(anyMap())).thenReturn(stored("true", 1));
        when(dao.existsLocationStock(TENANT)).thenReturn(true);
        assertThatThrownBy(() -> service.deletePolicy(TENANT, ACTOR, 9L, 1))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatus()).isEqualTo(HttpStatus.CONFLICT));
        verify(dao, never()).deletePolicy(anyMap());

        when(dao.existsLocationStock(TENANT)).thenReturn(false);
        service.deletePolicy(TENANT, ACTOR, 9L, 1);
        verify(dao).deletePolicy(anyMap());
    }

    @Test
    void deletingADisabledWmsPolicyOrAnotherPolicyDoesNotCheckStock() throws Exception {
        when(dao.selectPolicyByIdForUpdate(anyMap())).thenReturn(stored("false", 1));
        service.deletePolicy(TENANT, ACTOR, 9L, 1);

        SystemPolicyVO other = stored("true", 1);
        other.setPolicyCode("SOME_FLAG");
        when(dao.selectPolicyByIdForUpdate(anyMap())).thenReturn(other);
        service.deletePolicy(TENANT, ACTOR, 9L, 1);

        verify(dao, never()).existsLocationStock(anyLong());
    }

    private SystemPolicySaveRequestVO request(boolean value, int version) throws Exception {
        return objectMapper.readValue("{\"policyCode\":\"" + CODE + "\",\"policyName\":\"WMS 사용여부\","
                + "\"category\":\"재고관리\",\"valueType\":\"BOOLEAN\",\"value\":" + value
                + ",\"version\":" + version + "}", SystemPolicySaveRequestVO.class);
    }

    private SystemPolicyVO stored(String valueJson, int version) {
        SystemPolicyVO vo = new SystemPolicyVO();
        vo.setPolicyId(9L);
        vo.setPolicyCode(CODE);
        vo.setPolicyName("WMS 사용여부");
        vo.setCategory("재고관리");
        vo.setDescription("창고 Location 사용 여부(유료)");
        vo.setValueType("BOOLEAN");
        vo.setValueJson(valueJson);
        vo.setOptionsJson("[]");
        vo.setUnit("");
        vo.setVersion(version);
        vo.setSystemPolicy(false);
        vo.setUpdatedAt("2026-12-04T10:00:00");
        return vo;
    }
}
