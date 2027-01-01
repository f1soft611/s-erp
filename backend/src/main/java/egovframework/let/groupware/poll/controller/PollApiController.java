package egovframework.let.groupware.poll.controller;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.groupware.poll.domain.model.PollResponseSaveVO;
import egovframework.let.groupware.poll.domain.model.PollSyncVO;
import egovframework.let.groupware.poll.service.PollService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/groupware/polls")
@Tag(name = "Poll", description = "에디터 글에 붙인 투표·설문")
@SecurityRequirement(name = "Authorization")
public class PollApiController {
    private final PollService service;
    private final ResultVoHelper resultVoHelper;

    @Operation(summary = "대상 글들의 투표·설문 묶음 조회", security = @SecurityRequirement(name = "Authorization"))
    @GetMapping
    public ResultVO list(@AuthenticationPrincipal LoginVO user, @RequestParam String ownerType,
            @RequestParam List<Long> ownerIds) throws Exception {
        Map<String, Object> result = new HashMap<String, Object>();
        result.put("resultList", service.list(user, ownerType, ownerIds));
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    @Operation(summary = "대상 글의 투표·설문 전체 저장", security = @SecurityRequirement(name = "Authorization"))
    @PutMapping
    public ResultVO sync(@AuthenticationPrincipal LoginVO user, @RequestParam String ownerType,
            @RequestParam Long ownerId, @RequestBody PollSyncVO input) throws Exception {
        Map<String, Object> result = new HashMap<String, Object>();
        result.put("resultList", service.sync(user, ownerType, ownerId, input));
        result.put("message", "투표·설문이 저장되었습니다.");
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }

    @Operation(summary = "투표·설문 응답 제출(다시 제출하면 덮어쓰기)",
            security = @SecurityRequirement(name = "Authorization"))
    @PutMapping("/{pollId:\\d+}/response")
    public ResultVO respond(@AuthenticationPrincipal LoginVO user, @PathVariable Long pollId,
            @RequestBody PollResponseSaveVO input) throws Exception {
        Map<String, Object> result = new HashMap<String, Object>();
        result.put("item", service.respond(user, pollId, input));
        result.put("message", "응답이 저장되었습니다.");
        return resultVoHelper.buildFromMap(result, ResponseCode.SUCCESS);
    }
}
