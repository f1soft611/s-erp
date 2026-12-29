package egovframework.let.system.tenants.service;

import java.util.regex.Pattern;

import egovframework.let.system.tenants.domain.model.TenantAdminVO;
import egovframework.let.system.tenants.domain.model.TenantCompanyVO;
import egovframework.let.system.tenants.domain.model.TenantCreateRequestVO;

/** 생성 요청의 값을 다듬고 확인한다. 어긋나면 IllegalArgumentException. */
public final class TenantCreateRequestValidator {

    /** 새 테넌트마다 만드는 플랫폼 관리자 로그인 ID. 회사 관리자는 쓸 수 없다. */
    public static final String PLATFORM_LOGIN_ID = "f1soft";

    private static final Pattern LOGIN_ID = Pattern.compile("[A-Za-z0-9._-]{4,30}");
    private static final Pattern BUSINESS_NO = Pattern.compile("\\d{3}-?\\d{2}-?\\d{5}");

    private TenantCreateRequestValidator() {
    }

    public static TenantCreateRequestVO validate(TenantCreateRequestVO request) {
        if (request == null || request.getCompany() == null || request.getAdmin() == null) {
            throw new IllegalArgumentException("회사 정보와 최초 관리자를 입력해 주세요.");
        }
        TenantCompanyVO company = request.getCompany();
        String businessNo = company.getBusinessNo() == null ? "" : company.getBusinessNo().trim();
        if (!BUSINESS_NO.matcher(businessNo).matches()) {
            throw new IllegalArgumentException("사업자등록번호 10자리를 입력해 주세요.");
        }
        String digits = businessNo.replace("-", "");
        company.setBusinessNo(digits.substring(0, 3) + "-" + digits.substring(3, 5) + "-" + digits.substring(5));
        company.setCompanyName(required(company.getCompanyName(), 200, "회사명"));
        company.setPresidentName(optional(company.getPresidentName(), 100, "대표자명"));
        company.setCorporateNo(optional(company.getCorporateNo(), 14, "법인등록번호"));
        company.setBusinessType(optional(company.getBusinessType(), 200, "업태"));
        company.setBusinessCategory(optional(company.getBusinessCategory(), 200, "종목"));
        company.setPostCode(optional(company.getPostCode(), 20, "우편번호"));
        company.setAddress(optional(company.getAddress(), 500, "주소"));
        company.setTelephoneNo(optional(company.getTelephoneNo(), 50, "전화번호"));
        company.setFacsimileNo(optional(company.getFacsimileNo(), 50, "팩스번호"));

        TenantAdminVO admin = request.getAdmin();
        admin.setAdminName(required(admin.getAdminName(), 100, "관리자 이름"));
        admin.setAdminEmail(required(admin.getAdminEmail(), 100, "관리자 이메일"));
        String loginId = required(admin.getLoginId(), 30, "로그인 ID");
        if (!LOGIN_ID.matcher(loginId).matches() || PLATFORM_LOGIN_ID.equalsIgnoreCase(loginId)) {
            throw new IllegalArgumentException("로그인 ID는 영문·숫자·`.`·`_`·`-` 4~30자이며 " + PLATFORM_LOGIN_ID + "은 쓸 수 없습니다.");
        }
        admin.setLoginId(loginId);
        return request;
    }

    private static String required(String value, int max, String label) {
        String trimmed = optional(value, max, label);
        if (trimmed == null) {
            throw new IllegalArgumentException(label + "을(를) 입력해 주세요.");
        }
        return trimmed;
    }

    private static String optional(String value, int max, String label) {
        String trimmed = value == null ? "" : value.trim();
        if (trimmed.length() > max) {
            throw new IllegalArgumentException(label + "은(는) " + max + "자 이내로 입력해 주세요.");
        }
        return trimmed.isEmpty() ? null : trimmed;
    }
}
