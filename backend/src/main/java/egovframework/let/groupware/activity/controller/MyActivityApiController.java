package egovframework.let.groupware.activity.controller;

import java.util.HashMap;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.groupware.activity.domain.model.MyActivityPageVO;
import egovframework.let.groupware.activity.service.MyActivityService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/v1/groupware/my-activities")
@Tag(name = "MyActivityApiController", description = "알림함 내 활동 API")
public class MyActivityApiController {

    private final ResultVoHelper resultVoHelper;
    private final MyActivityService activityService;

    public MyActivityApiController(ResultVoHelper resultVoHelper, MyActivityService activityService) {
        this.resultVoHelper = resultVoHelper;
        this.activityService = activityService;
    }

    @Operation(summary = "내 활동 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping
    public ResultVO list(@RequestParam(required = false) String kind,
            @RequestParam(required = false) String moduleCd,
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to,
            @RequestParam(defaultValue = "20") int limit,
            @RequestParam(required = false) String before,
            @AuthenticationPrincipal LoginVO user) throws Exception {
        if (user == null || user.getTenantId() == null || !StringUtils.hasText(user.getId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, ResponseCode.AUTH_ERROR.getMessage());
        }
        MyActivityPageVO page = activityService.list(user, kind, moduleCd, from, to, limit, before);
        Map<String, Object> resultMap = new HashMap<String, Object>();
        resultMap.put("resultList", page.getItems());
        resultMap.put("hasNext", page.isHasNext());
        resultMap.put("nextBefore", page.getNextBefore());
        return resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS);
    }
}
