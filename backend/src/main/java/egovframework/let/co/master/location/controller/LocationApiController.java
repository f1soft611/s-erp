package egovframework.let.co.master.location.controller;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.EgovAccessControlHelper;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.co.master.location.domain.model.LocationBatchSaveRequestVO;
import egovframework.let.co.master.location.domain.model.LocationDefaultsVO;
import egovframework.let.co.master.location.domain.model.LocationMaterialBatchSaveRequestVO;
import egovframework.let.co.master.location.service.LocationService;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

/**
 * 창고 Location·품목 기본 보관위치 API. 응답·오류·권한은 창고관리(WarehouseApiController)와 같다.
 * 사양서 docs/spec/20261204/20261204_003_창고Location_품목기본위치_상세사양서.md 3절
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/co/master/locations")
@Tag(name = "LocationApiController", description = "창고 Location 관리")
public class LocationApiController {

    private final ResultVoHelper resultVoHelper;
    private final LocationService locationService;

    @GetMapping
    public ResultVO listLocations(
            @RequestParam(required = false) Long warehouseId,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String useAt,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        Map<String, Object> resultMap = new HashMap<>();
        resultMap.put("resultList", locationService.listLocations(user.getTenantId(), warehouseId, keyword, useAt));
        return resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS);
    }

    @PostMapping("/save-batch")
    public ResponseEntity<ResultVO> saveBatch(
            @RequestBody LocationBatchSaveRequestVO payload,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAdmin(user);
        Map<String, Object> resultMap = new HashMap<>();
        resultMap.put("item", locationService.saveBatch(user.getTenantId(), resolveUserId(user), payload));
        return ResponseEntity.ok(resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS));
    }

    @GetMapping("/{locationId}/materials")
    public ResultVO listMaterials(
            @PathVariable Long locationId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        Map<String, Object> resultMap = new HashMap<>();
        resultMap.put("resultList", locationService.listMaterials(user.getTenantId(), locationId));
        return resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS);
    }

    @PostMapping("/{locationId}/materials/save-batch")
    public ResponseEntity<ResultVO> saveMaterials(
            @PathVariable Long locationId,
            @RequestBody LocationMaterialBatchSaveRequestVO payload,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAdmin(user);
        Map<String, Object> resultMap = new HashMap<>();
        resultMap.put("item", locationService.saveMaterials(user.getTenantId(), resolveUserId(user), locationId,
                payload));
        return ResponseEntity.ok(resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS));
    }

    /** 입고 화면이 자동으로 채울 품목+창고 기본 위치와 WMS 사용 여부. 사양서 3.6 */
    @GetMapping("/defaults")
    public ResultVO listDefaults(
            @RequestParam(required = false) String materialIds,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        LocationDefaultsVO defaults = locationService.listDefaults(user.getTenantId(), parseIds(materialIds));
        Map<String, Object> resultMap = new HashMap<>();
        resultMap.put("wmsEnabled", defaults.isWmsEnabled());
        resultMap.put("defaults", defaults.getDefaults());
        return resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS);
    }

    /** 위치 선택 도움창 목록. 사양서 3.7 */
    @GetMapping("/picker")
    public ResultVO listPickerOptions(
            @RequestParam(required = false) Long warehouseId,
            @RequestParam(required = false) Long materialId,
            @RequestParam(required = false) String keyword,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        Map<String, Object> resultMap = new HashMap<>();
        resultMap.put("resultList",
                locationService.listPickerOptions(user.getTenantId(), warehouseId, materialId, keyword));
        return resultVoHelper.buildFromMap(resultMap, ResponseCode.SUCCESS);
    }

    static List<Long> parseIds(String value) {
        List<Long> ids = new ArrayList<Long>();
        if (!StringUtils.hasText(value)) {
            return ids;
        }
        for (String token : value.split(",")) {
            String trimmed = token.trim();
            if (trimmed.isEmpty()) {
                continue;
            }
            try {
                ids.add(Long.valueOf(trimmed));
            } catch (NumberFormatException ex) {
                throw new IllegalArgumentException("품목 ID 형식이 올바르지 않습니다.");
            }
        }
        return ids;
    }

    private void requireAdmin(LoginVO user) {
        if (!EgovAccessControlHelper.isTenantAdmin(user)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, ResponseCode.AUTH_ERROR.getMessage());
        }
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ResultVO> handleInputError(IllegalArgumentException ex) {
        Map<String, Object> errorMap = new HashMap<>();
        errorMap.put("message", ex.getMessage());
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(resultVoHelper.buildFromMap(errorMap, ResponseCode.INPUT_CHECK_ERROR, ex.getMessage()));
    }

    private Long resolveUserId(LoginVO user) {
        if (user == null || !StringUtils.hasText(user.getUniqId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 사용자 정보를 확인할 수 없습니다.");
        }
        try {
            return Long.valueOf(user.getUniqId().trim());
        } catch (NumberFormatException ex) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 사용자 정보를 확인할 수 없습니다.");
        }
    }
}
