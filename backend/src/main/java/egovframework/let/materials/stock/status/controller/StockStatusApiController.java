package egovframework.let.materials.stock.status.controller;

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
import egovframework.let.materials.stock.status.domain.model.StockStatusSearchVO;
import egovframework.let.materials.stock.status.service.StockStatusService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

/**
 * 재고현황(현재고·수불 이력) 조회 API 요청을 처리하는 읽기 전용 컨트롤러 클래스.
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/materials/stock-status")
@Tag(name = "StockStatusApiController", description = "재고현황 조회")
public class StockStatusApiController {

    private static final String TAG = "StockStatusApiController";

    private final ResultVoHelper resultVoHelper;
    private final StockStatusService stockStatusService;

    @Operation(summary = "재고현황 목록",
            description = "보기 단위(LOT/ITEM/WAREHOUSE_ITEM)와 조건에 맞는 현재고를 조회한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @GetMapping
    public ResultVO listStatus(
            @RequestParam(required = false) String groupBy,
            @RequestParam(required = false) Long warehouseId,
            @RequestParam(required = false) String locationCode,
            @RequestParam(required = false) String materialKeyword,
            @RequestParam(required = false) String lotNo,
            @RequestParam(required = false) String expireFrom,
            @RequestParam(required = false) String expireTo,
            @RequestParam(required = false) String periodFrom,
            @RequestParam(required = false) String periodTo,
            @RequestParam(required = false, defaultValue = "false") boolean includeZero,
            @RequestParam(required = false) Integer nearDays,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        StockStatusSearchVO search = new StockStatusSearchVO();
        search.setGroupBy(groupBy);
        search.setWarehouseId(warehouseId);
        search.setLocationCode(locationCode);
        search.setMaterialKeyword(materialKeyword);
        search.setLotNo(lotNo);
        search.setExpireFrom(expireFrom);
        search.setExpireTo(expireTo);
        search.setPeriodFrom(periodFrom);
        search.setPeriodTo(periodTo);
        search.setIncludeZero(includeZero);
        search.setNearDays(nearDays);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("item", stockStatusService.listStatus(user.getTenantId(), search));
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    @Operation(summary = "재고 수불 이력",
            description = "재고 단위(창고·Location·품목·LOT) 또는 품목·창고 합산의 수불 이력과 합계를 조회한다",
            security = { @SecurityRequirement(name = "Authorization") }, tags = { TAG })
    @GetMapping("/ledger")
    public ResultVO listLedger(
            @RequestParam(required = false) Long warehouseId,
            @RequestParam Long materialId,
            @RequestParam(required = false) String locationCode,
            @RequestParam(required = false) Long lotId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAuthenticated(user);
        Map<String, Object> values = new HashMap<String, Object>();
        values.put("item",
                stockStatusService.listLedger(user.getTenantId(), warehouseId, materialId, locationCode, lotId));
        return resultVoHelper.buildFromMap(values, ResponseCode.SUCCESS);
    }

    private void requireAuthenticated(LoginVO user) {
        if (user == null || user.getTenantId() == null || !StringUtils.hasText(user.getId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }
}
