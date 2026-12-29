package egovframework.let.uat.uia.web;

import java.util.concurrent.Callable;
import egovframework.let.system.tenants.routing.TenantDbContext;
import egovframework.let.system.tenants.routing.TenantDbRoutes;
import java.util.HashMap;
import java.util.concurrent.atomic.AtomicBoolean;

import javax.annotation.Resource;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;

import org.egovframe.rte.fdl.cmmn.trace.LeaveaTrace;
import org.egovframe.rte.fdl.property.EgovPropertyService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.ui.ModelMap;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import egovframework.com.cmm.EgovMessageSource;
import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.jwt.EgovJwtTokenUtil;
import egovframework.let.system.history.access.domain.model.SystemAccessLogVO;
import egovframework.let.system.history.access.service.SystemAccessLogService;
import egovframework.let.uat.uia.service.EgovLoginService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@RestController
@Tag(name = "EgovLoginApiController", description = "로그인 관련")
public class EgovLoginApiController {

    @Resource(name = "loginService")
    private EgovLoginService loginService;

    @Resource(name = "egovMessageSource")
    private EgovMessageSource egovMessageSource;

    @Resource(name = "propertiesService")
    protected EgovPropertyService propertiesService;

    @Resource(name = "leaveaTrace")
    private LeaveaTrace leaveaTrace;

    @Autowired
    private EgovJwtTokenUtil jwtTokenUtil;

    @Autowired
    private TenantDbRoutes tenantDbRoutes;

    /** 접속 이력 기록. 설정되지 않은 환경(단위 테스트 등)에서는 기록을 건너뛴다. */
    @Autowired(required = false)
    private SystemAccessLogService systemAccessLogService;

    /** 서비스 미설정 경고를 한 번만 남기기 위한 플래그. */
    private final AtomicBoolean missingServiceWarned = new AtomicBoolean(false);

    /** 접속 이력 서비스가 없으면 최초 1회 경고를 남기고 false 를 반환한다. */
    private boolean isAccessLogAvailable() {
        if (systemAccessLogService != null) {
            return true;
        }
        if (missingServiceWarned.compareAndSet(false, true)) {
            log.warn("systemAccessLogService 미설정: 접속 이력이 기록되지 않습니다");
        }
        return false;
    }

    /** 로그인 성공 이력. 기록 실패가 로그인 응답을 바꾸지 않는다. */
    private void recordLoginSuccess(LoginVO loginResultVO, HttpServletRequest request) {
        try {
            if (!isAccessLogAvailable() || loginResultVO == null) {
                return;
            }
            SystemAccessLogVO vo = new SystemAccessLogVO();
            vo.setTenantId(loginResultVO.getTenantId());
            vo.setEventCd("LOGIN_OK");
            vo.setLoginCode(loginResultVO.getId());
            vo.setUserNm(loginResultVO.getName());
            vo.setIp(resolveClientIp(request));
            vo.setUserAgent(request.getHeader("User-Agent"));
            systemAccessLogService.record(vo);
        } catch (Exception e) {
            log.warn("로그인 성공 이력 기록 실패: {}", e.getMessage());
        }
    }

    /**
     * 로그인 실패 이력. 클라이언트가 tenantId 를 직접 보낸 요청(위조 가능)과, 서비스가 tenantCode 로도
     * tenantId 를 채우지 못한 경우(알 수 없는 테넌트)는 기록하지 않는다.
     * @param clientTenantId actionLogin 호출 전에 요청 본문에서 읽은 tenantId
     */
    private void recordLoginFailure(Long clientTenantId, LoginVO requestVO, LoginVO loginResultVO,
            HttpServletRequest request) {
        try {
            if (!isAccessLogAvailable() || requestVO == null || clientTenantId != null
                    || requestVO.getTenantId() == null) {
                return;
            }
            SystemAccessLogVO vo = new SystemAccessLogVO();
            vo.setTenantId(requestVO.getTenantId());
            vo.setEventCd("LOGIN_FAIL");
            vo.setLoginCode(requestVO.getId());
            vo.setFailReason(loginResultVO != null && loginResultVO.isAccountLocked()
                    ? "ACCOUNT_LOCKED" : "INVALID_CREDENTIALS");
            vo.setIp(resolveClientIp(request));
            vo.setUserAgent(request.getHeader("User-Agent"));
            systemAccessLogService.record(vo);
        } catch (Exception e) {
            log.warn("로그인 실패 이력 기록 실패: {}", e.getMessage());
        }
    }

    /** 로그아웃 이력. 인증된 사용자(테넌트 확인 가능)가 있을 때만 기록한다. */
    private void recordLogout(LoginVO user, HttpServletRequest request) {
        try {
            if (!isAccessLogAvailable() || user == null || user.getTenantId() == null) {
                return;
            }
            SystemAccessLogVO vo = new SystemAccessLogVO();
            vo.setTenantId(user.getTenantId());
            vo.setEventCd("LOGOUT");
            vo.setLoginCode(user.getId());
            vo.setUserNm(user.getName());
            vo.setIp(resolveClientIp(request));
            vo.setUserAgent(request.getHeader("User-Agent"));
            systemAccessLogService.record(vo);
        } catch (Exception e) {
            log.warn("로그아웃 이력 기록 실패: {}", e.getMessage());
        }
    }

    /** X-Forwarded-For 첫 값(공백 제거), 없으면 remoteAddr. 신뢰할 수 있는 리버스 프록시가 헤더를 설정한다고 가정한다. */
    private String resolveClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null) {
            String first = forwarded.split(",")[0].trim();
            if (!first.isEmpty()) {
                return first;
            }
        }
        return request.getRemoteAddr();
    }

    /** 로그인 실패 메시지. 잠금으로 거부된 경우만 구분해 안내하고 나머지는 기존 실패 문구를 쓴다. */
    private String loginFailureMessage(LoginVO loginResultVO) {
        if (loginResultVO != null && loginResultVO.isAccountLocked()) {
            return "계정이 잠겼습니다. 관리자에게 문의해 주세요.";
        }
        return egovMessageSource.getMessage("fail.common.login");
    }

    @Operation(summary = "일반 로그인", description = "일반 로그인 처리", tags = {"EgovLoginApiController"})
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "로그인 성공"),
        @ApiResponse(responseCode = "300", description = "로그인 실패")
    })
    @PostMapping(value = "/auth/login", consumes = {MediaType.APPLICATION_JSON_VALUE, MediaType.TEXT_HTML_VALUE})
    public HashMap<String, Object> actionLogin(@RequestBody LoginVO loginVO, HttpServletRequest request) throws Exception {
        // 본문에서 보낸 tenantId 는 비우기 전에 담아 둔다(위조 가능한 값의 실패는 이력에 남기지 않는다).
        Long clientTenantId = loginVO.getTenantId();
        return inTenantDb(loginVO, () -> sessionLogin(loginVO, clientTenantId, request));
    }

    private HashMap<String, Object> sessionLogin(LoginVO loginVO, Long clientTenantId, HttpServletRequest request) throws Exception {
        HashMap<String, Object> resultMap = new HashMap<>();

        LoginVO loginResultVO = loginService.actionLogin(loginVO);
        if (loginResultVO != null && loginResultVO.getId() != null && !"".equals(loginResultVO.getId())) {
            request.getSession().setAttribute("LoginVO", loginResultVO);
            resultMap.put("resultVO", loginResultVO);
            resultMap.put("resultCode", "200");
            resultMap.put("resultMessage", "성공 !!!");
            recordLoginSuccess(loginResultVO, request);
        } else {
            resultMap.put("resultVO", loginResultVO);
            resultMap.put("resultCode", "300");
            resultMap.put("resultMessage", loginFailureMessage(loginResultVO));
            recordLoginFailure(clientTenantId, loginVO, loginResultVO, request);
        }
        return resultMap;
    }

    @Operation(summary = "JWT 로그인", description = "JWT 로그인 처리", tags = {"EgovLoginApiController"})
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "로그인 성공"),
        @ApiResponse(responseCode = "300", description = "로그인 실패")
    })
    @PostMapping(value = "/auth/login-jwt")
    public HashMap<String, Object> actionLoginJWT(@RequestBody LoginVO loginVO, HttpServletRequest request, ModelMap model) throws Exception {
        Long clientTenantId = loginVO.getTenantId();
        return inTenantDb(loginVO, () -> jwtLogin(loginVO, clientTenantId, request));
    }

    private HashMap<String, Object> jwtLogin(LoginVO loginVO, Long clientTenantId, HttpServletRequest request) throws Exception {
        HashMap<String, Object> resultMap = new HashMap<>();

        LoginVO loginResultVO = loginService.actionLogin(loginVO);
        if (loginResultVO != null && loginResultVO.getId() != null && !loginResultVO.getId().equals("")) {
            String jwtToken = jwtTokenUtil.generateToken(loginResultVO);
            String refreshToken = jwtTokenUtil.generateRefreshToken(loginResultVO);
            request.getSession().setAttribute("LoginVO", loginResultVO);
            resultMap.put("resultVO", loginResultVO);
            resultMap.put("jToken", jwtToken);
            resultMap.put("refreshToken", refreshToken);
            resultMap.put("resultCode", "200");
            resultMap.put("resultMessage", "성공 !!!");
            recordLoginSuccess(loginResultVO, request);
        } else {
            resultMap.put("resultVO", loginResultVO);
            resultMap.put("resultCode", "300");
            resultMap.put("resultMessage", loginFailureMessage(loginResultVO));
            recordLoginFailure(clientTenantId, loginVO, loginResultVO, request);
        }
        return resultMap;
    }

    @Operation(summary = "플랫폼 관리자 JWT 로그인", description = "플랫폼 관리자 계정만 로그인할 수 있는 JWT 로그인 처리", tags = {"EgovLoginApiController"})
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "로그인 성공"),
        @ApiResponse(responseCode = "300", description = "로그인 실패")
    })
    @PostMapping(value = "/auth/login-jwt/admin")
    public HashMap<String, Object> actionLoginAdminJWT(@RequestBody LoginVO loginVO, HttpServletRequest request) throws Exception {
        Long clientTenantId = loginVO.getTenantId();
        return inTenantDb(loginVO, () -> jwtLogin(loginVO, clientTenantId, request));
    }


    /**
     * 테넌트코드가 가리키는 DB에서 로그인한다. 코드가 있으면 본문의 tenantId 는 믿지 않는다
     * (서비스는 tenantId 가 있으면 코드보다 먼저 쓴다).
     */
    private HashMap<String, Object> inTenantDb(LoginVO loginVO, Callable<HashMap<String, Object>> login)
            throws Exception {
        String tenantCode = loginVO.getTenantCode() == null ? "" : loginVO.getTenantCode().trim();
        TenantDbRoutes.Route route = null;
        if (!tenantCode.isEmpty()) {
            loginVO.setTenantId(null);
            route = tenantDbRoutes == null ? null : tenantDbRoutes.byTenantCode(tenantCode);
        }
        if (route != null && route.isBlocked()) {
            HashMap<String, Object> resultMap = new HashMap<>();
            resultMap.put("resultVO", new LoginVO());
            resultMap.put("resultCode", "300");
            resultMap.put("resultMessage", loginFailureMessage(new LoginVO()));
            return resultMap;
        }
        try (TenantDbContext.Scope scope = TenantDbContext.use(route == null ? null : route.getDbName())) {
            return login.call();
        }
    }

    @Operation(summary = "JWT 토큰 리프레쉬", description = "리프레쉬 토큰을 사용하여 새로운 액세스 토큰을 발급받습니다", tags = {"EgovLoginApiController"})
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "토큰 리프레쉬 성공"),
        @ApiResponse(responseCode = "401", description = "리프레쉬 토큰이 유효하지 않음")
    })
    @PostMapping(value = "/auth/refresh")
    public HashMap<String, Object> refreshToken(@RequestBody HashMap<String, String> request) {
        HashMap<String, Object> resultMap = new HashMap<>();
        String refreshToken = request.get("refreshToken");

        if (refreshToken == null || refreshToken.trim().isEmpty()) {
            resultMap.put("resultCode", "401");
            resultMap.put("resultMessage", "리프레쉬 토큰이 제공되지 않았습니다");
            return resultMap;
        }

        if (!jwtTokenUtil.isValidRefreshToken(refreshToken)) {
            resultMap.put("resultCode", "401");
            resultMap.put("resultMessage", "유효하지 않은 리프레쉬 토큰입니다");
            return resultMap;
        }

        TenantDbContext.Scope scope = null;
        try {
            LoginVO loginVO = jwtTokenUtil.getLoginVOFromToken(refreshToken);
            if (loginVO == null) {
                resultMap.put("resultCode", "401");
                resultMap.put("resultMessage", "토큰에서 사용자 정보를 추출할 수 없습니다");
                return resultMap;
            }

            if (tenantDbRoutes != null) {
                TenantDbRoutes.Route route = loginVO.getTenantId() == null
                        ? null : tenantDbRoutes.refresh(loginVO.getTenantId());
                if (route == null || route.isBlocked()) {
                    resultMap.put("resultCode", "401");
                    resultMap.put("resultMessage", "사용할 수 없는 계정입니다");
                    return resultMap;
                }
                scope = TenantDbContext.use(route.getDbName());
            }

            // 미허용·퇴직 처리된 계정은 갱신 토큰이 남아 있어도 더 이상 이어서 쓰지 못하게 한다.
            if (!loginService.isLoginable(loginVO.getTenantId(), loginVO.getId())) {
                resultMap.put("resultCode", "401");
                resultMap.put("resultMessage", "사용할 수 없는 계정입니다");
                return resultMap;
            }

            loginVO.setPasswordChangeRequired(
                    loginService.isPasswordChangeRequired(loginVO.getTenantId(), loginVO.getId()));
            String newAccessToken = jwtTokenUtil.generateToken(loginVO);
            resultMap.put("jToken", newAccessToken);
            resultMap.put("resultCode", "200");
            resultMap.put("resultMessage", "토큰 리프레쉬 성공");
        } catch (Exception e) {
            log.error("토큰 리프레쉬 실패: " + e.getMessage(), e);
            resultMap.put("resultCode", "500");
            resultMap.put("resultMessage", "토큰 리프레쉬 실패");
        } finally {
            if (scope != null) {
                scope.close();
            }
        }
        return resultMap;
    }

    @Operation(summary = "로그아웃", description = "로그아웃 처리(JWT,일반 관계 없이)", security = {@SecurityRequirement(name = "Authorization")}, tags = {"EgovLoginApiController"})
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "로그아웃 성공")
    })
    @PostMapping(value = "/auth/logout")
    public ResultVO actionLogoutJSON(@RequestBody(required = false) HashMap<String, Object> params,
                                    HttpServletRequest request, HttpServletResponse response,
                                    @AuthenticationPrincipal LoginVO loginUser) throws Exception {
        ResultVO resultVO = new ResultVO();
        log.info("=== 로그아웃 시작 ===");
        // SecurityContext 를 비우기 전에 기록한다.
        recordLogout(loginUser, request);
        new SecurityContextLogoutHandler().logout(request, response, null);
        resultVO.setResultCode(ResponseCode.SUCCESS.getCode());
        resultVO.setResultMessage(ResponseCode.SUCCESS.getMessage());
        return resultVO;
    }
}

