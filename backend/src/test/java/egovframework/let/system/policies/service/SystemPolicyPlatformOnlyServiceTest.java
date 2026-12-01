package egovframework.let.system.policies.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Collections;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.databind.ObjectMapper;

import egovframework.let.system.policies.domain.model.SystemPolicySaveRequestVO;
import egovframework.let.system.policies.domain.model.SystemPolicyTenantValueVO;
import egovframework.let.system.policies.domain.model.SystemPolicyVO;
import egovframework.let.system.policies.domain.repository.SystemPolicyDAO;
import egovframework.let.system.policies.service.impl.SystemPolicyServiceImpl;

/** 플랫폼 전용 정책(platform_only_at) 노출·수정 제한 서비스 계약. */
class SystemPolicyPlatformOnlyServiceTest {

    private static final Long TENANT = 1L;
    private static final Long ACTOR = 42L;
    private static final String MODE_OPTIONS =
            "[{\"value\":\"AUTO\",\"label\":\"자동 생성\"},{\"value\":\"MANUAL\",\"label\":\"수동 등록\"}]";

    private final ObjectMapper objectMapper = new ObjectMapper();
    private SystemPolicyDAO dao;
    private SystemPolicyServiceImpl service;

    @BeforeEach
    void setUp() {
        dao = mock(SystemPolicyDAO.class);
        service = new SystemPolicyServiceImpl(dao);
    }

    @Test
    void nonPlatformListExcludesPlatformOnlyPoliciesAndHidesTheFlag() throws Exception {
        SystemPolicyVO normal = stored(5L, "MEMO", "TEXT", "\"a\"", "[]", false, "N", 3);
        when(dao.selectPolicyList(anyMap())).thenReturn(Collections.singletonList(normal));

        assertThat(service.listPolicies(TENANT, false)).hasSize(1);
        assertThat(normal.getPlatformOnlyAt()).isNull();
        verify(dao).selectPolicyList(argThat(p -> TENANT.equals(p.get("tenantId"))
                && Boolean.TRUE.equals(p.get("excludePlatformOnly"))));
    }

    @Test
    void platformAdminListSeesAllAndKeepsTheFlag() throws Exception {
        SystemPolicyVO only = stored(6L, "GRID_DECIMAL_SALES", "NUMBER", "2", "[]", false, "Y", 1);
        when(dao.selectPolicyList(anyMap())).thenReturn(Collections.singletonList(only));

        assertThat(service.listPolicies(TENANT, true).get(0).getPlatformOnlyAt()).isEqualTo("Y");
        verify(dao).selectPolicyList(argThat(p -> Boolean.FALSE.equals(p.get("excludePlatformOnly"))));
    }

    @Test
    void nonPlatformUpdateOfPlatformOnlyPolicyIsIndistinguishableFromMissing() throws Exception {
        // SQL 이 걸러 주지 못한 경우(모의 DAO 가 행을 돌려줘도)에도 서비스가 없는 정책과 같은 404 로 처리한다.
        when(dao.selectPolicyByIdForUpdate(anyMap())).thenReturn(
                stored(6L, "GRID_DECIMAL_SALES", "NUMBER", "2", "[]", false, "Y", 1));
        ResponseStatusException hidden = thrown(
                () -> service.updatePolicy(TENANT, ACTOR, 6L, request(valueOnly("NUMBER", "3", 1)), false));
        when(dao.selectPolicyByIdForUpdate(anyMap())).thenReturn(null);
        ResponseStatusException missing = thrown(
                () -> service.updatePolicy(TENANT, ACTOR, 6L, request(valueOnly("NUMBER", "3", 1)), false));

        assertThat(hidden.getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(hidden.getStatus()).isEqualTo(missing.getStatus());
        assertThat(hidden.getReason()).isEqualTo(missing.getReason());
        verify(dao, never()).updatePolicy(anyMap());
        verify(dao, never()).insertPolicyHistory(anyMap());
        verify(dao, atLeastOnce()).selectPolicyByIdForUpdate(
                argThat(p -> Boolean.TRUE.equals(p.get("excludePlatformOnly"))));
    }

    @Test
    void nonPlatformHistoryOfPlatformOnlyPolicyIsEmptyLikeMissing() throws Exception {
        when(dao.selectPolicyHistoryList(anyMap())).thenReturn(Collections.emptyList());

        assertThat(service.listHistory(TENANT, 6L, false)).isEmpty();
        verify(dao).selectPolicyHistoryList(argThat(p -> Boolean.TRUE.equals(p.get("excludePlatformOnly"))
                && Long.valueOf(6L).equals(p.get("policyId"))));
        assertThat(service.listHistory(TENANT, 6L, true)).isEmpty();
        verify(dao).selectPolicyHistoryList(argThat(p -> Boolean.FALSE.equals(p.get("excludePlatformOnly"))));
    }

    @Test
    void nonPlatformMayUpdateNormalPolicyValueWithVersionAndHistory() throws Exception {
        when(dao.selectPolicyByIdForUpdate(anyMap())).thenReturn(stored(5L, "MEMO", "TEXT", "\"a\"", "[]", false, "N", 3));
        when(dao.updatePolicy(anyMap())).thenReturn(1);
        when(dao.selectPolicyById(anyMap())).thenReturn(stored(5L, "MEMO", "TEXT", "\"b\"", "[]", false, "N", 4));

        // 값·버전만 보낸 요청(정의 필드 없음)
        SystemPolicyVO result = service.updatePolicy(TENANT, ACTOR, 5L,
                request("{\"value\":\"b\",\"version\":3}"), false);

        InOrder order = inOrder(dao);
        order.verify(dao).selectPolicyByIdForUpdate(argThat(p -> Boolean.TRUE.equals(p.get("excludePlatformOnly"))));
        order.verify(dao).updatePolicy(argThat(p -> Integer.valueOf(3).equals(p.get("version"))
                && "\"b\"".equals(p.get("valueJson")) && "MEMO".equals(p.get("policyName"))
                && "c".equals(p.get("category")) && "N".equals(p.get("platformOnlyAt"))));
        order.verify(dao).insertPolicyHistory(argThat(p -> "UPDATE".equals(p.get("action"))
                && "\"a\"".equals(p.get("beforeValueJson")) && "\"b\"".equals(p.get("afterValueJson"))
                && ACTOR.equals(p.get("actorId"))));
        assertThat(result.getVersion()).isEqualTo(4);
        assertThat(result.getPlatformOnlyAt()).isNull();
    }

    @Test
    void nonPlatformUpdateStillUsesOptimisticLock() throws Exception {
        when(dao.selectPolicyByIdForUpdate(anyMap())).thenReturn(stored(5L, "MEMO", "TEXT", "\"a\"", "[]", false, "N", 3));
        ResponseStatusException stale = thrown(() -> service.updatePolicy(TENANT, ACTOR, 5L,
                request("{\"value\":\"b\",\"version\":2}"), false));
        assertThat(stale.getStatus()).isEqualTo(HttpStatus.CONFLICT);
        verify(dao, never()).updatePolicy(anyMap());
    }

    @Test
    void nonPlatformMayResendUnchangedDefinitionFields() throws Exception {
        when(dao.selectPolicyByIdForUpdate(anyMap())).thenReturn(stored(5L, "MEMO", "TEXT", "\"a\"", "[]", false, "N", 3));
        when(dao.updatePolicy(anyMap())).thenReturn(1);
        service.updatePolicy(TENANT, ACTOR, 5L, request("{\"policyCode\":\"MEMO\",\"policyName\":\"MEMO\","
                + "\"category\":\"c\",\"valueType\":\"TEXT\",\"description\":\"\",\"unit\":\"\",\"value\":\"b\","
                + "\"platformOnlyAt\":\"N\",\"version\":3}"), false);
        verify(dao).updatePolicy(argThat(p -> "\"b\"".equals(p.get("valueJson"))));
    }

    @Test
    void nonPlatformCannotChangeDefinitionFields() throws Exception {
        when(dao.selectPolicyByIdForUpdate(anyMap())).thenReturn(stored(5L, "MEMO", "TEXT", "\"a\"", "[]", false, "N", 3));
        String[] patches = {
                "\"policyName\":\"다른 이름\"", "\"category\":\"다른 분류\"", "\"description\":\"설명 변경\"",
                "\"unit\":\"원\"", "\"minValue\":1", "\"maxValue\":9",
                "\"options\":[{\"value\":\"A\",\"label\":\"가\"}]",
        };
        for (String patch : patches) {
            ResponseStatusException ex = thrown(() -> service.updatePolicy(TENANT, ACTOR, 5L,
                    request("{" + patch + ",\"value\":\"b\",\"version\":3}"), false));
            assertThat(ex.getStatus()).as(patch).isEqualTo(HttpStatus.FORBIDDEN);
        }
        verify(dao, never()).updatePolicy(anyMap());
        verify(dao, never()).insertPolicyHistory(anyMap());
    }

    @Test
    void platformOnlyFlagCannotBeChangedByNonPlatform() throws Exception {
        when(dao.selectPolicyByIdForUpdate(anyMap())).thenReturn(stored(5L, "MEMO", "TEXT", "\"a\"", "[]", false, "N", 3));
        ResponseStatusException ex = thrown(() -> service.updatePolicy(TENANT, ACTOR, 5L,
                request("{\"platformOnlyAt\":\"Y\",\"value\":\"b\",\"version\":3}"), false));
        assertThat(ex.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
        verify(dao, never()).updatePolicy(anyMap());
    }

    @Test
    void nonPlatformKeepsSalesBuiltinPoliciesAccess() throws Exception {
        // system_policy_at='Y' 인 영업 정책은 platform_only_at='N' 이므로 비플랫폼도 값 변경이 가능하다.
        when(dao.selectPolicyByIdForUpdate(anyMap())).thenReturn(
                stored(3L, "DELIVERY_PLAN_MODE", "SELECT", "\"AUTO\"", MODE_OPTIONS, true, "N", 1));
        when(dao.selectTenantPolicyValuesForUpdate(TENANT)).thenReturn(tenantValues("AUTO", "BLOCK"));
        when(dao.updateTenantDeliveryPlanMode(anyMap())).thenReturn(1);
        when(dao.updatePolicy(anyMap())).thenReturn(1);

        service.updatePolicy(TENANT, ACTOR, 3L, request("{\"value\":\"MANUAL\",\"version\":1}"), false);

        verify(dao).updateTenantDeliveryPlanMode(argThat(p -> "MANUAL".equals(p.get("value"))));
        verify(dao).updatePolicy(argThat(p -> "N".equals(p.get("platformOnlyAt"))));
        verify(dao).insertPolicyHistory(argThat(p -> "UPDATE".equals(p.get("action"))));
    }

    @Test
    void platformAdminUpdateWithoutPlatformOnlyKeepsExisting() throws Exception {
        when(dao.selectPolicyByIdForUpdate(anyMap())).thenReturn(
                stored(6L, "GRID_DECIMAL_SALES", "NUMBER", "2", "[]", false, "Y", 1));
        when(dao.updatePolicy(anyMap())).thenReturn(1);
        service.updatePolicy(TENANT, ACTOR, 6L, request("{\"policyName\":\"x\",\"category\":\"c\",\"valueType\":\"NUMBER\","
                + "\"minValue\":0,\"maxValue\":6,\"value\":3,\"version\":1}"), true);
        verify(dao).updatePolicy(argThat(p -> "Y".equals(p.get("platformOnlyAt"))));
        verify(dao).selectPolicyByIdForUpdate(argThat(p -> Boolean.FALSE.equals(p.get("excludePlatformOnly"))));
    }

    @Test
    void platformAdminMayChangeFlagAndInvalidValueIsRejected() throws Exception {
        when(dao.selectPolicyByIdForUpdate(anyMap())).thenReturn(stored(5L, "MEMO", "TEXT", "\"a\"", "[]", false, "N", 3));
        when(dao.updatePolicy(anyMap())).thenReturn(1);
        service.updatePolicy(TENANT, ACTOR, 5L, request("{\"policyName\":\"x\",\"category\":\"c\",\"valueType\":\"TEXT\","
                + "\"value\":\"a\",\"platformOnlyAt\":\"Y\",\"version\":3}"), true);
        verify(dao).updatePolicy(argThat(p -> "Y".equals(p.get("platformOnlyAt"))));

        ResponseStatusException bad = thrown(() -> service.updatePolicy(TENANT, ACTOR, 5L,
                request("{\"policyName\":\"x\",\"category\":\"c\",\"valueType\":\"TEXT\",\"value\":\"a\","
                        + "\"platformOnlyAt\":\"X\",\"version\":3}"), true));
        assertThat(bad.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void platformAdminCannotMarkBuiltInSystemPolicyPlatformOnly() throws Exception {
        when(dao.selectPolicyByIdForUpdate(anyMap())).thenReturn(
                stored(3L, "DELIVERY_PLAN_MODE", "SELECT", "\"AUTO\"", MODE_OPTIONS, true, "N", 1));
        ResponseStatusException ex = thrown(() -> service.updatePolicy(TENANT, ACTOR, 3L,
                request("{\"value\":\"MANUAL\",\"platformOnlyAt\":\"Y\",\"version\":1}"), true));
        assertThat(ex.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        verify(dao, never()).updatePolicy(anyMap());
        verify(dao, never()).updateTenantDeliveryPlanMode(anyMap());
    }

    @Test
    void createDefaultsPlatformOnlyToNAndAcceptsExplicitFlag() throws Exception {
        when(dao.insertPolicy(anyMap())).thenReturn(20L);
        service.createPolicy(TENANT, ACTOR, request("{\"policyCode\":\"MEMO_A\",\"policyName\":\"x\",\"category\":\"c\","
                + "\"valueType\":\"TEXT\",\"value\":\"v\"}"));
        verify(dao).insertPolicy(argThat(p -> "N".equals(p.get("platformOnlyAt"))));
        service.createPolicy(TENANT, ACTOR, request("{\"policyCode\":\"MEMO_B\",\"policyName\":\"x\",\"category\":\"c\","
                + "\"valueType\":\"TEXT\",\"value\":\"v\",\"platformOnlyAt\":\"Y\"}"));
        verify(dao).insertPolicy(argThat(p -> "Y".equals(p.get("platformOnlyAt"))));
        ResponseStatusException bad = thrown(() -> service.createPolicy(TENANT, ACTOR, request(
                "{\"policyCode\":\"MEMO_C\",\"policyName\":\"x\",\"category\":\"c\",\"valueType\":\"TEXT\","
                        + "\"value\":\"v\",\"platformOnlyAt\":\"maybe\"}")));
        assertThat(bad.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void gridDecimalsServiceStillReadsPlatformOnlyPoliciesForEveryone() throws Exception {
        SystemPolicyVO sales = new SystemPolicyVO();
        sales.setPolicyCode("GRID_DECIMAL_SALES");
        sales.setValueJson("2");
        when(dao.selectGridDecimalPolicies(TENANT)).thenReturn(Collections.singletonList(sales));

        assertThat(service.getGridDecimals(TENANT)).containsOnlyKeys("SALES");
        verify(dao).selectGridDecimalPolicies(TENANT);
    }

    private ResponseStatusException thrown(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        try {
            call.call();
        } catch (ResponseStatusException ex) {
            return ex;
        } catch (Throwable ex) {
            throw new AssertionError("ResponseStatusException expected", ex);
        }
        throw new AssertionError("ResponseStatusException expected");
    }

    private String valueOnly(String type, String value, int version) {
        return "{\"valueType\":\"" + type + "\",\"value\":" + value + ",\"version\":" + version + "}";
    }

    private SystemPolicySaveRequestVO request(String json) throws Exception {
        return objectMapper.readValue(json, SystemPolicySaveRequestVO.class);
    }

    private SystemPolicyTenantValueVO tenantValues(String mode, String over) {
        SystemPolicyTenantValueVO vo = new SystemPolicyTenantValueVO();
        vo.setDeliveryPlanMode(mode);
        vo.setOverDeliveryPolicy(over);
        return vo;
    }

    private SystemPolicyVO stored(Long id, String code, String type, String valueJson, String optionsJson,
            boolean system, String platformOnly, int version) {
        SystemPolicyVO vo = new SystemPolicyVO();
        vo.setPolicyId(id);
        vo.setPolicyCode(code);
        vo.setPolicyName(code);
        vo.setCategory("c");
        vo.setDescription("");
        vo.setValueType(type);
        vo.setValueJson(valueJson);
        vo.setOptionsJson(optionsJson);
        vo.setUnit("");
        vo.setVersion(version);
        vo.setSystemPolicy(system);
        vo.setPlatformOnlyAt(platformOnly);
        vo.setUpdatedAt("2026-11-05T10:00:00");
        return vo;
    }
}
