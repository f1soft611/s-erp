package egovframework.let.system.policies.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.databind.ObjectMapper;

import egovframework.let.system.policies.domain.model.SystemPolicySaveRequestVO;
import egovframework.let.system.policies.domain.model.SystemPolicyVO;
import egovframework.let.system.policies.domain.repository.SystemPolicyDAO;
import egovframework.let.system.policies.service.impl.SystemPolicyServiceImpl;

/** 재고관리 소수점 정책(GRID_DECIMAL_STOCK)과 연계 업무 모듈 정책의 수량(number) 자릿수 양방향 검증. */
class SystemPolicyStockDecimalTest {

    private static final Long TENANT = 1L;
    private static final Long ACTOR = 42L;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private SystemPolicyDAO dao;
    private SystemPolicyServiceImpl service;

    @BeforeEach
    void setUp() {
        dao = mock(SystemPolicyDAO.class);
        service = new SystemPolicyServiceImpl(dao);
    }

    @Test
    void rejectsLoweringStockBelowALinkedModuleQuantityPlaces() throws Exception {
        givenPolicies(policy("STOCK", 6), policy("MATERIALS", 0), policy("SALES", 3), policy("PRODUCTION", 2));
        givenStored("STOCK", 6);

        assertBadRequest(() -> update(5L, 2), "영업관리");
        verify(dao, never()).updatePolicy(anyMap());
    }

    @Test
    void allowsLoweringStockDownToTheHighestLinkedModuleQuantityPlaces() throws Exception {
        givenPolicies(policy("STOCK", 6), policy("MATERIALS", 0), policy("SALES", 3), policy("PRODUCTION", 2));
        givenStored("STOCK", 6);
        when(dao.updatePolicy(anyMap())).thenReturn(1);

        update(5L, 3);

        verify(dao).updatePolicy(anyMap());
    }

    @Test
    void rejectsRaisingALinkedModuleAboveStockQuantityPlaces() throws Exception {
        givenPolicies(policy("STOCK", 3), policy("MATERIALS", 0), policy("SALES", 3), policy("PRODUCTION", 2));
        givenStored("SALES", 3);

        assertBadRequest(() -> update(5L, 4), "재고관리");
        verify(dao, never()).updatePolicy(anyMap());
    }

    @Test
    void allowsRaisingALinkedModuleUpToStockQuantityPlaces() throws Exception {
        givenPolicies(policy("STOCK", 4), policy("MATERIALS", 0), policy("SALES", 3), policy("PRODUCTION", 2));
        givenStored("SALES", 3);
        when(dao.updatePolicy(anyMap())).thenReturn(1);

        update(5L, 4);

        verify(dao).updatePolicy(anyMap());
    }

    @Test
    void skipsTheCheckWhenNoStockPolicyExistsYet() throws Exception {
        givenPolicies(policy("MATERIALS", 0), policy("SALES", 3));
        givenStored("SALES", 3);
        when(dao.updatePolicy(anyMap())).thenReturn(1);

        update(5L, 6);

        verify(dao).updatePolicy(anyMap());
    }

    @Test
    void doesNotCheckModulesThatDoNotMoveStock() throws Exception {
        givenPolicies(policy("STOCK", 3), policy("HR", 0), policy("SALES", 3));
        givenStored("HR", 0);
        when(dao.updatePolicy(anyMap())).thenReturn(1);

        update(5L, 6);

        verify(dao).updatePolicy(anyMap());
    }

    @Test
    void comparesOnlyTheQuantityTypeNotUnitPriceOrAmount() throws Exception {
        // 재고는 수량(number)만 쓴다. SALES decimal(단가) 3자리가 재고 decimal 0자리보다 커도 거부하지 않는다.
        givenPolicies(policy("STOCK", 3), policy("SALES", 0));
        givenStored("SALES", 0);
        when(dao.updatePolicy(anyMap())).thenReturn(1);

        service.updatePolicy(TENANT, ACTOR, 5L, request("{\"valueType\":\"NUMBER\",\"version\":1,\"value\":"
                + rules(0, 6, 6) + "}"), false);

        verify(dao).updatePolicy(anyMap());
    }

    private void update(long policyId, int numberPlaces) throws Exception {
        service.updatePolicy(TENANT, ACTOR, policyId, request("{\"valueType\":\"NUMBER\",\"version\":1,\"value\":"
                + rules(numberPlaces, 2, 2) + "}"), false);
    }

    private void givenStored(String module, int numberPlaces) {
        SystemPolicyVO vo = policy(module, numberPlaces);
        vo.setPolicyId(5L);
        vo.setPolicyName("GRID_DECIMAL_" + module);
        vo.setCategory("소수점 관리");
        vo.setDescription("");
        vo.setValueType("NUMBER");
        vo.setOptionsJson("[]");
        vo.setUnit("자리");
        vo.setMinValue(java.math.BigDecimal.ZERO);
        vo.setMaxValue(java.math.BigDecimal.valueOf(6));
        vo.setVersion(1);
        vo.setSystemPolicy(true);
        vo.setUpdatedAt("2026-12-09T10:00:00");
        try {
            when(dao.selectPolicyByIdForUpdate(anyMap())).thenReturn(vo);
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }

    private void givenPolicies(SystemPolicyVO... policies) throws Exception {
        List<SystemPolicyVO> list = new ArrayList<SystemPolicyVO>();
        for (SystemPolicyVO p : policies) {
            list.add(p);
        }
        when(dao.selectGridDecimalPolicies(TENANT)).thenReturn(list);
    }

    private static SystemPolicyVO policy(String module, int numberPlaces) {
        SystemPolicyVO vo = new SystemPolicyVO();
        vo.setPolicyCode("GRID_DECIMAL_" + module);
        vo.setValueJson(rules(numberPlaces, 2, 2));
        return vo;
    }

    private static String rules(int number, int decimal, int currency) {
        return "{\"number\":" + rule(number) + ",\"decimal\":" + rule(decimal) + ",\"currency\":" + rule(currency) + "}";
    }

    private static String rule(int places) {
        return "{\"places\":" + places + ",\"rounding\":\"HALF_UP\",\"trailingZeros\":\"FIXED\"}";
    }

    private SystemPolicySaveRequestVO request(String json) throws Exception {
        return objectMapper.readValue(json, SystemPolicySaveRequestVO.class);
    }

    private void assertBadRequest(org.assertj.core.api.ThrowableAssert.ThrowingCallable call, String messagePart) {
        assertThatThrownBy(call).isInstanceOfSatisfying(ResponseStatusException.class, ex -> {
            assertThat(ex.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
            assertThat(ex.getReason()).contains(messagePart);
        });
    }
}
