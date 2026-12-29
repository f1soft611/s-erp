package egovframework.com.common.controller;

import java.time.Clock;
import egovframework.let.system.tenants.routing.TenantDbContext;
import egovframework.let.system.tenants.routing.TenantDbRoutes;
import java.util.HashMap;
import java.util.Map;

import javax.servlet.http.HttpServletRequest;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.databind.ObjectMapper;

import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.com.common.service.CommonMailSendService;
import egovframework.com.common.service.CommonShareService;
import egovframework.com.common.service.CommonShareService.ShareMeta;
import egovframework.com.common.service.ShareAccessException;
import egovframework.com.common.service.ShareRateLimiter;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.Getter;
import lombok.Setter;

/** 로그인 없이 쓰는 공유 문서 열람 API. */
@RestController
@RequestMapping("/api/public")
@Tag(name = "CommonSharePublicApiController", description = "공통 문서 공유 공개 열람 API")
public class CommonSharePublicApiController {

    private static final byte[] TRANSPARENT_GIF = new byte[] {
        0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, (byte) 0x80, 0x00, 0x00,
        0x00, 0x00, 0x00, (byte) 0xff, (byte) 0xff, (byte) 0xff, 0x21, (byte) 0xf9, 0x04, 0x01,
        0x00, 0x00, 0x00, 0x00, 0x2c, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
        0x02, 0x02, 0x44, 0x01, 0x00, 0x3b
    };

    private final ResultVoHelper resultVoHelper;
    private final CommonShareService shareService;
    private final CommonMailSendService mailSendService;
    private final ShareRateLimiter rateLimiter;
    private final ObjectMapper objectMapper;
    private final TenantDbRoutes routes;
    // 메일 프록시는 여러 수신자가 같은 IP를 쓰므로 공유 링크보다 넉넉한 별도 한도를 둔다.
    private final ShareRateLimiter pixelLimiter = new ShareRateLimiter(300, Clock.systemDefaultZone());

    public CommonSharePublicApiController(ResultVoHelper resultVoHelper, CommonShareService shareService,
            CommonMailSendService mailSendService, ShareRateLimiter rateLimiter, ObjectMapper objectMapper,
            TenantDbRoutes routes) {
        this.resultVoHelper = resultVoHelper;
        this.shareService = shareService;
        this.mailSendService = mailSendService;
        this.rateLimiter = rateLimiter;
        this.objectMapper = objectMapper;
        this.routes = routes;
    }

    @Operation(summary = "공유 링크 상태(내용 없음)")
    @GetMapping("/shares/{token}")
    public ResponseEntity<ResultVO> meta(@PathVariable String token, HttpServletRequest request) throws Exception {
        throttle(request);
        ShareMeta meta;
        try (TenantDbContext.Scope scope = routes.openForToken(token)) {
            meta = shareService.findMeta(token, clientIp(request), userAgent(request));
        }
        Map<String, Object> result = new HashMap<String, Object>();
        result.put("available", meta.isAvailable());
        result.put("docType", meta.getDocType());
        result.put("docTitle", meta.getDocTitle());
        result.put("status", meta.getStatus());
        return noStore(resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS));
    }

    @Operation(summary = "접근 코드 확인 후 문서 내용 반환")
    @PostMapping("/shares/{token}/verify")
    public ResponseEntity<ResultVO> verify(@PathVariable String token, @RequestBody(required = false) VerifyRequest body,
            HttpServletRequest request) throws Exception {
        throttle(request);
        try (TenantDbContext.Scope scope = routes.openForToken(token)) {
            String payload = shareService.verify(token, body == null ? null : body.getCode(), clientIp(request),
                    userAgent(request));
            Map<String, Object> result = new HashMap<String, Object>();
            result.put("payload", objectMapper.readTree(payload));
            return noStore(resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS));
        } catch (ShareAccessException e) {
            Map<String, Object> result = new HashMap<String, Object>();
            result.put("reason", e.getMessage());
            return ResponseEntity.status(HttpStatus.FORBIDDEN).cacheControl(CacheControl.noStore())
                    .body(resultVoHelper.buildFromMap(result, ResponseCode.AUTH_ERROR, ShareAccessException.MESSAGE));
        }
    }

    @Operation(summary = "인쇄 기록")
    @PostMapping("/shares/{token}/print-log")
    public ResponseEntity<Void> printLog(@PathVariable String token, HttpServletRequest request) throws Exception {
        throttle(request);
        try (TenantDbContext.Scope scope = routes.openForToken(token)) {
            shareService.logPrint(token, clientIp(request), userAgent(request));
        }
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }

    @Operation(summary = "메일 열람 트래킹 픽셀")
    @GetMapping("/mail-track/{trackToken}.gif")
    public ResponseEntity<byte[]> track(@PathVariable String trackToken, HttpServletRequest request) throws Exception {
        // 한도를 넘으면 기록만 하지 않는다. 로그인 없이 부를 수 있어 테넌트 DB의 작은 연결 풀을 지켜야 한다.
        if (pixelLimiter.tryAcquire(clientIp(request))) {
            try (TenantDbContext.Scope scope = routes.openForToken(trackToken)) {
                mailSendService.recordPixelOpen(trackToken);
            } catch (RuntimeException e) {
                // 기록 실패가 메일 화면에 영향을 주지 않도록 같은 이미지를 돌려준다.
            }
        }
        return ResponseEntity.ok().contentType(MediaType.IMAGE_GIF).cacheControl(CacheControl.noStore())
                .body(TRANSPARENT_GIF);
    }

    /** 본문이 없거나 깨진 verify 요청도 다른 실패와 똑같은 403으로 돌려준다(500으로 상태를 드러내지 않는다). */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public void unreadableBody() {
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, ShareAccessException.MESSAGE);
    }

    private void throttle(HttpServletRequest request) {
        if (!rateLimiter.tryAcquire(clientIp(request))) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "잠시 후 다시 시도해 주세요.");
        }
    }

    private ResponseEntity<ResultVO> noStore(ResultVO body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);
    }

    private String clientIp(HttpServletRequest request) {
        String ip = request.getRemoteAddr();
        return ip == null ? "" : (ip.length() > 64 ? ip.substring(0, 64) : ip);
    }

    private String userAgent(HttpServletRequest request) {
        String ua = request.getHeader("User-Agent");
        return ua == null ? null : (ua.length() > 300 ? ua.substring(0, 300) : ua);
    }

    @Getter
    @Setter
    public static class VerifyRequest {
        private String code;
    }
}
