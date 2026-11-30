package egovframework.let.materials.common;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.HashMap;
import java.util.Map;

import egovframework.com.cmm.DecimalColumnContract;
import egovframework.com.cmm.DecimalPolicy;
import egovframework.let.system.policies.service.SystemPolicyService;

/** 구매자재·품질 서비스 테스트용 소수점 정책(수량 0자리, 단가·금액 2자리, 반올림 HALF_UP). */
public final class DecimalPolicyTestSupport {
    private DecimalPolicyTestSupport() {
    }

    public static SystemPolicyService policyService() {
        return policyService(0, 2, 2);
    }

    public static SystemPolicyService policyService(int number, int decimal, int currency) {
        Map<String, Map<String, Object>> policies = new HashMap<String, Map<String, Object>>();
        for (String module : new String[] { "MATERIALS", "QUALITY" }) {
            Map<String, Object> rules = new HashMap<String, Object>();
            rules.put("number", rule(number));
            rules.put("decimal", rule(decimal));
            rules.put("currency", rule(currency));
            policies.put(module, rules);
        }
        SystemPolicyService service = mock(SystemPolicyService.class);
        try {
            when(service.getGridDecimals(any())).thenReturn(policies);
        } catch (Exception exception) {
            throw new IllegalStateException(exception);
        }
        return service;
    }

    /** 서비스 없이 계산기 등을 시험할 때 쓰는 모듈 정책. */
    public static DecimalPolicy policy(String module, String document) {
        try {
            return DecimalPolicy.forModule(module, policyService().getGridDecimals(1L),
                    DecimalColumnContract.forDocument(document));
        } catch (Exception exception) {
            throw new IllegalStateException(exception);
        }
    }

    private static Map<String, Object> rule(int places) {
        Map<String, Object> rule = new HashMap<String, Object>();
        rule.put("places", places);
        rule.put("rounding", "HALF_UP");
        rule.put("trailingZeros", "FIXED");
        return rule;
    }
}
