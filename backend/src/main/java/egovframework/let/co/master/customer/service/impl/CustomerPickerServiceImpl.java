package egovframework.let.co.master.customer.service.impl;

import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import egovframework.let.co.master.customer.domain.model.CustomerPickerKind1VO;
import egovframework.let.co.master.customer.domain.model.CustomerPickerVO;
import egovframework.let.co.master.customer.domain.repository.CustomerInfoDAO;
import egovframework.let.co.master.customer.service.CustomerPickerService;

@Service("customerPickerService")
public class CustomerPickerServiceImpl extends EgovAbstractServiceImpl implements CustomerPickerService {

    private static final int MAX_KEYWORD_LENGTH = 100;
    private static final Set<String> SYSTEM_CODES =
            new HashSet<>(Arrays.asList("HQ", "BRANCH", "PURCHASE", "SALES", "BOTH"));

    private final CustomerInfoDAO customerInfoDAO;

    public CustomerPickerServiceImpl(CustomerInfoDAO customerInfoDAO) {
        this.customerInfoDAO = customerInfoDAO;
    }

    @Override
    public List<CustomerPickerVO> listCustomers(
            Long tenantId, String keyword, Long businessKind1, String businessKind1SystemCode) throws Exception {
        requireTenant(tenantId);
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("limit", MAX_ROWS);

        String trimmedKeyword = StringUtils.hasText(keyword) ? keyword.trim() : null;
        if (trimmedKeyword != null) {
            if (trimmedKeyword.codePointCount(0, trimmedKeyword.length()) > MAX_KEYWORD_LENGTH) {
                throw new IllegalArgumentException("검색어는 " + MAX_KEYWORD_LENGTH + "자 이하여야 합니다.");
            }
            params.put("keyword", escapeLike(trimmedKeyword));
            String digits = trimmedKeyword.replaceAll("[^0-9]", "");
            if (!digits.isEmpty()) {
                params.put("keywordDigits", digits);
            }
        }

        if (businessKind1 != null) {
            params.put("businessKind1", businessKind1);
        } else if (StringUtils.hasText(businessKind1SystemCode)) {
            String code = businessKind1SystemCode.trim().toUpperCase(Locale.ROOT);
            if (!SYSTEM_CODES.contains(code)) {
                throw new IllegalArgumentException("알 수 없는 분류1 시스템 코드입니다.");
            }
            params.put("businessKind1SystemCode", code);
        }
        return customerInfoDAO.selectCustomerPickerList(params);
    }

    @Override
    public List<CustomerPickerKind1VO> listKind1Options(Long tenantId) throws Exception {
        requireTenant(tenantId);
        return customerInfoDAO.selectCustomerPickerKind1Options(tenantId);
    }

    private void requireTenant(Long tenantId) {
        if (tenantId == null) {
            throw new IllegalArgumentException("테넌트 정보가 없습니다.");
        }
    }

    /** ILIKE 패턴 문자(% _ \)를 문자 그대로 찾도록 이스케이프한다. */
    private String escapeLike(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
