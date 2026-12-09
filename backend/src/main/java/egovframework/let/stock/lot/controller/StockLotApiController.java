package egovframework.let.stock.lot.controller;

import java.math.BigDecimal;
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
import egovframework.let.stock.lot.service.StockLotService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

/**
 * 범용 재고 LOT 조회·FEFO 분할 제안 API 요청을 처리하는 읽기 전용 컨트롤러 클래스.
 *
 * @author S-ERP
 * @since 2026.12.09
 * @version 1.0
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/stock")
@Tag(name = "StockLotApiController", description = "재고 LOT 조회·FEFO 제안")
public class StockLotApiController {

    private static final String TAG = "StockLotApiController";

    private final ResultVoHelper resultVoHelper;
    private final StockLotService stockLotService;

    @Operation(summary = "재고 LOT 목록",
            description = "품목·창고(선택: Location)의 가용 LOT 행을 FEFO 순으로 조회한다. excludeSourceType/Id는 수정 중인 문서의 기존 출고 수량을 가용에 되돌려 계산한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @GetMapping("/lots")
    public ResultVO listLots(@RequestParam Long materialId, @RequestParam Long warehouseId,
            @RequestParam(required = false) String locationCode,
            @RequestParam(required = false) String excludeSourceType,
            @RequestParam(required = false) Long excludeSourceId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("resultList", stockLotService.listStockLots(user.getTenantId(), materialId, warehouseId,
                locationCode, excludeSourceType, excludeSourceId));
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @Operation(summary = "재고 LOT FEFO 분할 제안",
            description = "필요 수량(qty)을 FEFO로 채운 분할 제안을 조회한다. 재고가 모자라면 가능한 만큼만 채우고 shortageQty를 돌려준다. 조회 전용이다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @GetMapping("/lot-suggestions")
    public ResultVO suggestLots(@RequestParam Long materialId, @RequestParam Long warehouseId,
            @RequestParam BigDecimal qty,
            @RequestParam(required = false) String excludeSourceType,
            @RequestParam(required = false) Long excludeSourceId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("item", stockLotService.suggestLots(user.getTenantId(), materialId, warehouseId, qty,
                excludeSourceType, excludeSourceId));
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    private void requireAuthenticated(LoginVO user) {
        if (user == null || user.getTenantId() == null || !StringUtils.hasText(user.getId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }
}
