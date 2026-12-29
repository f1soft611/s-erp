package egovframework.com.jwt;

import egovframework.let.system.tenants.routing.TenantDbContext;
import egovframework.let.system.tenants.routing.TenantDbRoutes;
import egovframework.com.cmm.LoginVO;
import egovframework.let.utl.fcc.service.EgovStringUtil;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.web.filter.OncePerRequestFilter;

import javax.servlet.FilterChain;
import javax.servlet.ServletException;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Collections;

/**
 * fileName       : JwtAuthenticationFilter
 * author         : crlee
 * date           : 2023/06/11
 * description    :
 * ===========================================================
 * DATE              AUTHOR             NOTE
 * -----------------------------------------------------------
 * 2023/06/11        crlee       최초 생성
 */
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    @Autowired
    private EgovJwtTokenUtil jwtTokenUtil;
    @Autowired
    private TenantDbRoutes tenantDbRoutes;
    public static final String HEADER_STRING = "Authorization";
    public static final String PASSWORD_CHANGE_REQUIRED = "PASSWORD_CHANGE_REQUIRED";
    private static final String PASSWORD_CHANGE_PATH = "/api/v1/users/me/password";

    @Override //로그인 이후 HttpServletRequest 요청할 때마다 실행(스프링의 AOP기능)
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws IOException, ServletException {

        // step 1. request header에서 토큰을 가져온다.
        String jwtToken = EgovStringUtil.isNullToString(req.getHeader(HEADER_STRING)).trim();

        if (jwtToken.isEmpty()) {
            chain.doFilter(req, res);
            return;
        }

        if (jwtToken.startsWith("Bearer ")) {
            jwtToken = jwtToken.substring(7).trim();
        }

        if (jwtToken.isEmpty()) {
            chain.doFilter(req, res);
            return;
        }


        String dbName = null;

        // step 2. 토큰에 내용이 있는지 확인해서 id값을 가져옴
        // Exception 핸들링 추가처리 (토큰 유효성, 토큰 변조 여부, 토큰 만료여부)
        // 내부적으로 parse하는 과정에서 해당 여부들이 검증됨
        try {
            LoginVO loginVO = jwtTokenUtil.getLoginVOFromToken(jwtToken);
            logger.debug("===>>> id = " + loginVO.getId());
            logger.debug("jwtToken validated");
            logger.debug("===>>> loginVO.getUserSe() = "+loginVO.getUserSe());

            // 비밀번호를 변경해야 하는 계정은 변경 API와 /auth 경로 외에는 쓸 수 없다.
            if (loginVO.isPasswordChangeRequired() && !isAllowedWhilePasswordChangeRequired(req)) {
                SecurityContextHolder.clearContext();
                res.setStatus(HttpServletResponse.SC_FORBIDDEN);
                res.setContentType("application/json;charset=UTF-8");
                res.getWriter().write("{\"resultCode\":\"" + PASSWORD_CHANGE_REQUIRED
                        + "\",\"resultMessage\":\"비밀번호를 변경한 뒤에 이용할 수 있습니다.\"}");
                return;
            }

            if (tenantDbRoutes != null && usesTokenTenant(req)) {
                TenantDbRoutes.Route route;
                try {
                    route = loginVO.getTenantId() == null ? null : tenantDbRoutes.byTenantId(loginVO.getTenantId());
                } catch (RuntimeException e) {
                    // 어느 DB인지 모른 채 진행하면 중앙 DB를 쓰게 되므로 멈춘다.
                    logger.error("tenant database lookup failed: " + e.getClass().getName());
                    SecurityContextHolder.clearContext();
                    res.setStatus(HttpServletResponse.SC_SERVICE_UNAVAILABLE);
                    return;
                }
                if (route == null || route.isBlocked()) {
                    SecurityContextHolder.clearContext();
                    chain.doFilter(req, res);
                    return;
                }
                dbName = route.getDbName();
            }

            String role = mapRoleCode(loginVO);

            UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(
                    loginVO, null, Collections.singletonList(new SimpleGrantedAuthority(role))
            );

            authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(req));
            SecurityContextHolder.getContext().setAuthentication(authentication);

            logger.debug("authentication ===>>> " + authentication);
        } catch (InvalidJwtException e) {
            SecurityContextHolder.clearContext();
            logger.warn("Invalid JWT token: " + e.getMessage());
        }

        try (TenantDbContext.Scope scope = TenantDbContext.use(dbName)) {
            chain.doFilter(req, res);
        }
    }

    /** 공개 링크와 로그인·갱신은 붙어 온 토큰의 테넌트를 따르지 않는다. 로그아웃만 접속 이력 때문에 따른다. */
    private boolean usesTokenTenant(HttpServletRequest req) {
        String path = pathOf(req);
        if (path.startsWith("/api/public/")) {
            return false;
        }
        return !path.startsWith("/auth/") || "/auth/logout".equals(path);
    }

    private String pathOf(HttpServletRequest req) {
        String uri = req.getRequestURI() == null ? "" : req.getRequestURI();
        String contextPath = req.getContextPath() == null ? "" : req.getContextPath();
        return uri.startsWith(contextPath) ? uri.substring(contextPath.length()) : uri;
    }

    private boolean isAllowedWhilePasswordChangeRequired(HttpServletRequest req) {
        String uri = req.getRequestURI() == null ? "" : req.getRequestURI();
        String contextPath = req.getContextPath() == null ? "" : req.getContextPath();
        String path = uri.startsWith(contextPath) ? uri.substring(contextPath.length()) : uri;
        if (path.startsWith("/auth/")) {
            return true;
        }
        return "PUT".equalsIgnoreCase(req.getMethod()) && PASSWORD_CHANGE_PATH.equals(path);
    }

    private String mapRoleCode(LoginVO loginVO) {
        String roleCode = loginVO.getRoleCode();

        if (roleCode != null && !roleCode.isEmpty()) {
            String normalizedRoleCode = roleCode.trim();
            switch (normalizedRoleCode) {
                case "PLATFORM_ADMIN":
                case "ADMIN":
                    return "ROLE_ADMIN";
                case "TENANT_ADMIN":
                    return "ROLE_TENANT_ADMIN";
                case "TENANT_USER":
                    return "ROLE_USER";
                default:
                    return "ROLE_USER";
            }
        }

        return "ROLE_ADMIN".equals(loginVO.getGroupNm()) ? "ROLE_ADMIN" : "ROLE_USER";
    }
}
