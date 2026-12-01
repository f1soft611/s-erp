package egovframework.com.common.controller;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.com.common.domain.model.CommonShareLinkVO;
import egovframework.com.common.service.CommonMailSendService;
import egovframework.com.common.service.CommonMailSendService.MailSendResult;
import egovframework.com.common.service.CommonShareService;
import egovframework.com.common.service.CommonShareService.CreatedShare;
import egovframework.com.common.service.DuplicateMailException;
import egovframework.com.common.service.ShareConflictException;
import egovframework.com.common.service.ShareUnavailableException;
import egovframework.com.common.service.ShareDocumentProvider;
import egovframework.com.common.service.ShareDocumentProvider.SharedDocument;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.Getter;
import lombok.Setter;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "CommonShareApiController", description = "공통 문서 공유 API(로그인 필요)")
public class CommonShareApiController {

    private final ResultVoHelper resultVoHelper;
    private final CommonShareService shareService;
    private final CommonMailSendService mailSendService;
    private final Map<String, ShareDocumentProvider> providers = new HashMap<String, ShareDocumentProvider>();
    private final ObjectMapper objectMapper;
    private final String publicBaseUrl;

    public CommonShareApiController(ResultVoHelper resultVoHelper, CommonShareService shareService,
            CommonMailSendService mailSendService, List<ShareDocumentProvider> documentProviders,
            ObjectMapper objectMapper,
            @Value("${common.share.public-base-url:}") String publicBaseUrl) {
        this.resultVoHelper = resultVoHelper;
        this.shareService = shareService;
        this.mailSendService = mailSendService;
        for (ShareDocumentProvider provider : documentProviders) {
            this.providers.put(provider.docType(), provider);
        }
        this.objectMapper = objectMapper;
        String base = publicBaseUrl == null ? "" : publicBaseUrl.trim();
        while (base.endsWith("/")) {
            base = base.substring(0, base.length() - 1);
        }
        this.publicBaseUrl = base;
    }

    @Operation(summary = "문서 공유 생성", security = @SecurityRequirement(name = "Authorization"))
    @PostMapping("/common/shares")
    public ResultVO createShare(@RequestBody CreateShareRequest request, @AuthenticationPrincipal LoginVO user)
            throws Exception {
        requireAuthenticated(user);
        if (publicBaseUrl.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "공개 링크 주소가 설정되지 않아 공유할 수 없습니다. 관리자에게 문의해 주세요.");
        }
        ShareDocumentProvider provider = request == null || request.getDocType() == null
                ? null : providers.get(request.getDocType());
        if (provider == null || request.getDocRefId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "공유할 수 없는 문서입니다.");
        }
        try {
            // 공유 내용은 클라이언트가 보낸 것이 아니라 서버가 권한 확인 후 원본에서 읽어 만든다.
            SharedDocument document = provider.load(user, request.getDocRefId(), request.getOptions());
            CreatedShare created = shareService.create(user.getTenantId(), user.getId(), request.getDocType(),
                    request.getDocRefId(), document.getTitle(), objectMapper.writeValueAsString(document.getPayload()));
            Map<String, Object> result = new HashMap<String, Object>();
            result.put("shareId", created.getShareId());
            result.put("url", publicBaseUrl + "/share/" + created.getToken());
            result.put("code", created.getCode());
            result.put("expiresAt", created.getExpiresAt());
            return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage());
        } catch (AccessDeniedException e) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, e.getMessage());
        } catch (ShareConflictException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, e.getMessage());
        }
    }

    @Operation(summary = "공유 링크 메일 발송", security = @SecurityRequirement(name = "Authorization"))
    @PostMapping("/common/shares/{shareId}/mail")
    public ResultVO sendMail(@PathVariable Long shareId, @RequestBody SendMailRequest request,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        if (request == null || !StringUtils.hasText(request.getCode())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "공유 코드가 필요합니다.");
        }
        try {
            MailSendResult sent = mailSendService.sendShareMail(user.getTenantId(), user.getId(), shareId,
                    request.getCode(), request.getRecipientName(), request.getRecipientEmail());
            Map<String, Object> result = new HashMap<String, Object>();
            result.put("mailId", sent.getMailId());
            result.put("statusCd", sent.getStatusCd());
            result.put("failReason", sent.getFailReason());
            return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
        } catch (ShareUnavailableException e) {
            // 화면이 들고 있던 공유가 취소·만료된 경우: 새로 공유하도록 알린다.
            throw new ResponseStatusException(HttpStatus.GONE, e.getMessage());
        } catch (DuplicateMailException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, e.getMessage());
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage());
        } catch (IllegalStateException e) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, e.getMessage());
        } catch (AccessDeniedException e) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "공유를 만든 사용자만 사용할 수 있습니다.");
        }
    }

    @Operation(summary = "공유 취소", security = @SecurityRequirement(name = "Authorization"))
    @PostMapping("/common/shares/{shareId}/cancel")
    public ResultVO cancel(@PathVariable Long shareId, @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        try {
            shareService.cancel(user.getTenantId(), user.getId(), shareId);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, e.getMessage());
        } catch (AccessDeniedException e) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "공유를 만든 사용자만 취소할 수 있습니다.");
        }
        Map<String, Object> result = new HashMap<String, Object>();
        result.put("message", "공유가 취소되었습니다.");
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    @Operation(summary = "문서의 공유 목록", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping("/common/shares")
    public ResultVO list(@RequestParam String docType, @RequestParam Long docRefId,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        List<Map<String, Object>> items = new ArrayList<Map<String, Object>>();
        for (CommonShareLinkVO vo : shareService.listByDocument(user.getTenantId(), docType, docRefId)) {
            Map<String, Object> item = new LinkedHashMap<String, Object>();
            item.put("shareId", vo.getShareId());
            item.put("docTitle", vo.getDocTitle());
            item.put("status", vo.getStatus());
            item.put("expiresAt", vo.getExpiresAt());
            item.put("createdBy", vo.getCreatedBy());
            item.put("createdAt", vo.getCreatedAt());
            item.put("mine", user.getId() != null && user.getId().equals(vo.getCreatedBy()));
            items.add(item);
        }
        Map<String, Object> result = new HashMap<String, Object>();
        result.put("resultList", items);
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    private void requireAuthenticated(LoginVO user) {
        if (user == null || user.getTenantId() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증이 필요합니다.");
        }
    }

    @Getter
    @Setter
    public static class CreateShareRequest {
        private String docType;
        private Long docRefId;
        /** 표시 옵션(소수점 규칙 등). 문서 내용은 받지 않는다. */
        private JsonNode options;
    }

    @Getter
    @Setter
    public static class SendMailRequest {
        private String recipientName;
        private String recipientEmail;
        private String code;
    }
}
