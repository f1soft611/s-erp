package egovframework.let.groupware.schedule.controller;

import java.util.Collections;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.groupware.schedule.domain.model.ScheduleSaveVO;
import egovframework.let.groupware.schedule.service.ScheduleService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/groupware/schedules")
@Tag(name = "Schedule", description = "개인·전사·공유 일정")
public class ScheduleApiController {
    private final ScheduleService scheduleService;
    private final ResultVoHelper resultVoHelper;

    @GetMapping
    @Operation(summary = "기간 일정 조회", security = @SecurityRequirement(name = "Authorization"))
    public ResultVO list(@AuthenticationPrincipal LoginVO user, @RequestParam String startDate,
            @RequestParam String endDate) throws Exception {
        return item(scheduleService.list(user, startDate, endDate));
    }

    @PostMapping
    @Operation(summary = "일정 등록", security = @SecurityRequirement(name = "Authorization"))
    public ResultVO create(@AuthenticationPrincipal LoginVO user, @RequestBody ScheduleSaveVO input)
            throws Exception {
        return item(scheduleService.create(user, input));
    }

    @PutMapping("/{scheduleId}")
    @Operation(summary = "일정 수정", security = @SecurityRequirement(name = "Authorization"))
    public ResultVO update(@AuthenticationPrincipal LoginVO user, @PathVariable long scheduleId,
            @RequestBody ScheduleSaveVO input) throws Exception {
        return item(scheduleService.update(user, scheduleId, input));
    }

    @DeleteMapping("/{scheduleId}")
    @Operation(summary = "일정 삭제", security = @SecurityRequirement(name = "Authorization"))
    public ResultVO delete(@AuthenticationPrincipal LoginVO user, @PathVariable long scheduleId)
            throws Exception {
        scheduleService.delete(user, scheduleId);
        return item(scheduleId);
    }

    private ResultVO item(Object value) {
        return resultVoHelper.buildFromMap(Collections.singletonMap("item", value), ResponseCode.SUCCESS);
    }
}
