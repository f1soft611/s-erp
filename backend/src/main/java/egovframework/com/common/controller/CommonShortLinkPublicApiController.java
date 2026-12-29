package egovframework.com.common.controller;

import egovframework.let.system.tenants.routing.TenantDbContext;
import egovframework.let.system.tenants.routing.TenantDbRoutes;
import java.util.HashMap;
import java.util.Map;

import javax.servlet.http.HttpServletRequest;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.com.common.service.ShareRateLimiter;
import egovframework.com.common.service.CommonShortLinkService;

@RestController
@RequestMapping("/api/public/short-links")
public class CommonShortLinkPublicApiController {
    private final CommonShortLinkService service;
    private final ShareRateLimiter limiter;
    private final ResultVoHelper results;
    private final TenantDbRoutes routes;

    public CommonShortLinkPublicApiController(CommonShortLinkService service, ShareRateLimiter limiter,
            ResultVoHelper results, TenantDbRoutes routes) {
        this.routes = routes;
        this.service = service;
        this.limiter = limiter;
        this.results = results;
    }

    @GetMapping("/{code}")
    public ResponseEntity<ResultVO> classify(@PathVariable String code, HttpServletRequest request) {
        String ip = request.getRemoteAddr();
        if (!limiter.tryAcquire(ip == null ? "" : ip)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "잠시 후 다시 시도해 주세요.");
        }
        Map<String, Object> result = new HashMap<String, Object>();
        try (TenantDbContext.Scope scope = routes.openForToken(code)) {
            result.put("scope", service.scopeOf(code));
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(results.buildFromMap(result, ResponseCode.SUCCESS));
    }
}
