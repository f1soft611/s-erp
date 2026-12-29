package egovframework.let.system.tenants.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

import egovframework.let.system.tenants.domain.model.TenantAdminVO;
import egovframework.let.system.tenants.domain.model.TenantCompanyVO;
import egovframework.let.system.tenants.domain.model.TenantCreateRequestVO;

class TenantCreateRequestValidatorTest {

    static TenantCreateRequestVO request() {
        TenantCompanyVO company = new TenantCompanyVO();
        company.setBusinessNo("123-45-67890");
        company.setCompanyName(" 가나다 ");
        TenantAdminVO admin = new TenantAdminVO();
        admin.setAdminName("홍길동");
        admin.setAdminEmail("admin@example.com");
        admin.setLoginId("admin.kim");
        TenantCreateRequestVO request = new TenantCreateRequestVO();
        request.setCompany(company);
        request.setAdmin(admin);
        return request;
    }

    @Test
    void normalizesInputAndDerivesNames() {
        TenantCreateRequestVO valid = TenantCreateRequestValidator.validate(request());

        assertThat(valid.getCompany().getBusinessNo()).isEqualTo("123-45-67890");
        assertThat(valid.getCompany().getCompanyName()).isEqualTo("가나다");
        assertThat(valid.getCompany().getPresidentName()).isNull();
        assertThat(valid.tenantCode()).isEqualTo("T1234567890");
        assertThat(valid.dbName()).isEqualTo("serp_t1234567890");
    }

    @Test
    void rejectsBusinessNumberThatIsNotTenDigits() {
        for (String bad : new String[] {null, "", "123456789", "12345678901", "123-45-6789a", "1234567890;drop"}) {
            TenantCreateRequestVO request = request();
            request.getCompany().setBusinessNo(bad);
            assertThatThrownBy(() -> TenantCreateRequestValidator.validate(request)).as(String.valueOf(bad))
                    .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("사업자등록번호");
        }
    }

    @Test
    void requiresCompanyNameAndAdminFields() {
        TenantCreateRequestVO noCompany = request();
        noCompany.getCompany().setCompanyName("  ");
        TenantCreateRequestVO noName = request();
        noName.getAdmin().setAdminName(null);
        TenantCreateRequestVO noEmail = request();
        noEmail.getAdmin().setAdminEmail("");
        TenantCreateRequestVO noLogin = request();
        noLogin.getAdmin().setLoginId(null);
        TenantCreateRequestVO noBody = new TenantCreateRequestVO();
        for (TenantCreateRequestVO bad : new TenantCreateRequestVO[] {noCompany, noName, noEmail, noLogin, noBody, null}) {
            assertThatThrownBy(() -> TenantCreateRequestValidator.validate(bad))
                    .isInstanceOf(IllegalArgumentException.class);
        }
    }

    @Test
    void rejectsBadLoginIdAndTheReservedPlatformAccount() {
        for (String bad : new String[] {"abc", "한글아이디", "a b c d", "F1Soft", "f1soft"}) {
            TenantCreateRequestVO request = request();
            request.getAdmin().setLoginId(bad);
            assertThatThrownBy(() -> TenantCreateRequestValidator.validate(request)).as(bad)
                    .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("로그인 ID");
        }
    }

    @Test
    void rejectsValuesLongerThanTheColumns() {
        TenantCreateRequestVO request = request();
        request.getCompany().setCorporateNo("123456789012345");
        assertThatThrownBy(() -> TenantCreateRequestValidator.validate(request))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("법인등록번호");
    }
}
