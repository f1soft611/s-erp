package egovframework.let.system.tenants.routing;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 로그인 없이 여는 링크 코드의 테넌트 표시. 테넌트 DB에서 만든 코드는 "테넌트ID~난수"이고,
 * 중앙 DB에서 만든 코드는 표시가 없다. 표시는 어느 DB를 볼지만 정하며 열람 권한은 난수와 확인 코드가 지킨다.
 */
public final class TenantLinkToken {

    // 뒤쪽은 단축 코드(22자)나 메일 추적 코드(43자)만 받는다. 아무 문자열로 테넌트 DB를 열 수 없게 한다.
    private static final Pattern MARKED =
            Pattern.compile("([1-9]\\d{0,9})~(?:[A-Za-z0-9_-]{22}|[A-Za-z0-9_-]{43})");
    private static final Pattern SHORT_CODE = Pattern.compile("(?:[1-9]\\d{0,9}~)?[A-Za-z0-9_-]{21}[AQgw]");

    private TenantLinkToken() {
    }

    public static String mark(Long tenantId, String random) {
        return TenantDbContext.current() == null ? random : tenantId + "~" + random;
    }

    /** 표시가 없거나 형식이 다르면 null. */
    public static Long tenantIdOf(String code) {
        if (code == null) {
            return null;
        }
        Matcher matcher = MARKED.matcher(code);
        return matcher.matches() ? Long.valueOf(matcher.group(1)) : null;
    }

    public static boolean isShortCode(String code) {
        return code != null && SHORT_CODE.matcher(code).matches();
    }
}
