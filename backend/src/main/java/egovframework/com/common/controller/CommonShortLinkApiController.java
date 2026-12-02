package egovframework.com.common.controller;

import java.util.HashMap;
import java.util.Map;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.com.common.service.CommonShortLinkService;
import lombok.Getter;
import lombok.Setter;

@RestController
@RequestMapping("/api/v1/common/short-links")
public class CommonShortLinkApiController {
    private final CommonShortLinkService service;
    private final ResultVoHelper results;

    public CommonShortLinkApiController(CommonShortLinkService service, ResultVoHelper results) {
        this.service = service;
        this.results = results;
    }

    @PostMapping
    public ResultVO issue(@RequestBody IssueRequest request, @AuthenticationPrincipal LoginVO user) throws Exception {
        String code = service.issueInternal(user, request.getContentType(), request.getContentId());
        Map<String, Object> item = new HashMap<String, Object>();
        item.put("code", code);
        item.put("url", "/s/" + code);
        return wrap(item);
    }

    @GetMapping("/{code}")
    public ResultVO resolve(@PathVariable String code, @AuthenticationPrincipal LoginVO user) throws Exception {
        return wrap(service.resolveInternalDetails(user, code));
    }

    private ResultVO wrap(Map<String, Object> item) {
        Map<String, Object> result = new HashMap<String, Object>();
        result.put("item", item);
        return results.buildFromMap(result, ResponseCode.SUCCESS);
    }

    @Getter
    @Setter
    public static class IssueRequest {
        private String contentType;
        private Long contentId;
    }
}
