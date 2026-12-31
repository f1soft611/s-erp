package egovframework.let.search.controller;

import java.util.Collections;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.search.service.RelatedDocumentService;

@RestController
@RequestMapping("/api/v1/search/related")
public class RelatedDocumentApiController {
    private final ResultVoHelper resultVoHelper;
    private final RelatedDocumentService service;

    public RelatedDocumentApiController(ResultVoHelper resultVoHelper, RelatedDocumentService service) {
        this.resultVoHelper = resultVoHelper;
        this.service = service;
    }

    @GetMapping
    public ResultVO related(@AuthenticationPrincipal LoginVO user, @RequestParam String docType,
            @RequestParam long id) throws Exception {
        return resultVoHelper.buildFromMap(
                Collections.singletonMap("item", service.related(user, docType, id)), ResponseCode.SUCCESS);
    }
}
