package egovframework.let.materials.stock.status.service.impl;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.materials.stock.status.domain.model.StockLedgerResultVO;
import egovframework.let.materials.stock.status.domain.model.StockLedgerRowVO;
import egovframework.let.materials.stock.status.domain.model.StockStatusResultVO;
import egovframework.let.materials.stock.status.domain.model.StockStatusRowVO;
import egovframework.let.materials.stock.status.domain.model.StockStatusSearchVO;
import egovframework.let.materials.stock.status.domain.repository.StockStatusDAO;
import egovframework.let.materials.stock.status.service.StockStatusService;
import lombok.RequiredArgsConstructor;

/**
 * 재고현황 읽기 전용 조회 서비스 구현. 재고를 변경하지 않으며 StockLedgerService를 호출하지 않는다.
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Service("stockStatusService")
@RequiredArgsConstructor
public class StockStatusServiceImpl implements StockStatusService {

    static final int LEDGER_MAX_ROWS = 1000;
    static final int DEFAULT_NEAR_DAYS = 30;
    static final int MAX_NEAR_DAYS = 3650;
    private static final int KEYWORD_MAX_LENGTH = 100;

    private final StockStatusDAO statusDAO;

    @Override
    public StockStatusResultVO listStatus(Long tenantId, StockStatusSearchVO search) throws Exception {
        requireTenant(tenantId);
        StockStatusSearchVO condition = search == null ? new StockStatusSearchVO() : search;
        String groupBy = normalize(condition.getGroupBy());
        groupBy = groupBy == null ? "LOT" : groupBy.toUpperCase(Locale.ROOT);
        if (!"LOT".equals(groupBy) && !"ITEM".equals(groupBy) && !"WAREHOUSE_ITEM".equals(groupBy)) {
            throw badRequest("보기 단위가 올바르지 않습니다.");
        }
        int nearDays = condition.getNearDays() == null ? DEFAULT_NEAR_DAYS : condition.getNearDays().intValue();
        if (nearDays < 0 || nearDays > MAX_NEAR_DAYS) {
            throw badRequest("임박 기준일수는 0~" + MAX_NEAR_DAYS + " 사이로 입력해 주세요.");
        }
        LocalDate expireFrom = parseDate(condition.getExpireFrom(), "소비기한 시작일");
        LocalDate expireTo = parseDate(condition.getExpireTo(), "소비기한 종료일");
        if (expireFrom != null && expireTo != null && expireFrom.isAfter(expireTo)) {
            throw badRequest("소비기한 시작일은 종료일보다 늦을 수 없습니다.");
        }
        LocalDate periodFrom = parseDate(condition.getPeriodFrom(), "조회 시작일");
        LocalDate periodTo = parseDate(condition.getPeriodTo(), "조회 종료일");
        if (periodFrom != null && periodTo != null && periodFrom.isAfter(periodTo)) {
            throw badRequest("조회 시작일은 종료일보다 늦을 수 없습니다.");
        }
        Map<String, Object> params = tenantParams(tenantId);
        params.put("groupBy", groupBy);
        params.put("warehouseId", condition.getWarehouseId());
        // 합산 보기는 Location·LOT 단위가 없으므로 Location 조건을 쓰지 않는다.
        params.put("locationCode", "LOT".equals(groupBy) ? normalize(condition.getLocationCode()) : null);
        params.put("materialKeyword", limited(condition.getMaterialKeyword(), "품목 검색어"));
        params.put("lotNo", limited(condition.getLotNo(), "LOT번호"));
        params.put("expireFrom", expireFrom == null ? null : expireFrom.toString());
        params.put("expireTo", expireTo == null ? null : expireTo.toString());
        params.put("periodFrom", periodFrom == null ? null : periodFrom.toString());
        params.put("periodTo", periodTo == null ? null : periodTo.toString());
        params.put("periodSpecified", Boolean.valueOf(periodFrom != null || periodTo != null));
        params.put("includeZero", Boolean.valueOf(condition.isIncludeZero()));

        List<StockStatusRowVO> rows = statusDAO.selectStatusRows(params);
        LocalDate today = LocalDate.now();
        BigDecimal total = BigDecimal.ZERO;
        BigDecimal totalCarry = BigDecimal.ZERO;
        BigDecimal totalIn = BigDecimal.ZERO;
        BigDecimal totalOut = BigDecimal.ZERO;
        for (StockStatusRowVO row : rows) {
            row.setExpireStatus(expireStatus(row.getExpireDt(), today, nearDays));
            total = total.add(zeroIfNull(row.getStockQty()));
            totalCarry = totalCarry.add(zeroIfNull(row.getCarryQty()));
            totalIn = totalIn.add(zeroIfNull(row.getInQty()));
            totalOut = totalOut.add(zeroIfNull(row.getOutQty()));
        }
        StockStatusResultVO result = new StockStatusResultVO();
        result.setRows(rows);
        result.setTotalQty(total);
        result.setTotalCarryQty(totalCarry);
        result.setTotalInQty(totalIn);
        result.setTotalOutQty(totalOut);
        return result;
    }

    @Override
    public StockLedgerResultVO listLedger(Long tenantId, Long warehouseId, Long materialId, String locationCode,
            Long lotId) throws Exception {
        requireTenant(tenantId);
        if (materialId == null || materialId < 1L || (warehouseId != null && warehouseId < 1L)) {
            throw badRequest("품목을 지정해 주세요.");
        }
        // LOT를 지정하면 창고도 지정해야 한다(재고 단위). 품목별 합산 보기는 창고를 생략한다.
        if (lotId != null && warehouseId == null) {
            throw badRequest("LOT를 지정할 때는 창고도 지정해 주세요.");
        }
        if (lotId != null && lotId < 1L) {
            throw badRequest("LOT가 올바르지 않습니다.");
        }
        // LOT를 지정하면 Location도 함께 지정해야 한다(재고 단위). 합산 보기는 둘 다 생략한다.
        if (lotId != null && locationCode == null) {
            throw badRequest("LOT를 지정할 때는 Location도 지정해 주세요.");
        }
        Map<String, Object> params = tenantParams(tenantId);
        params.put("warehouseId", warehouseId);
        params.put("materialId", materialId);
        params.put("lotId", lotId);
        params.put("locationCode", lotId == null ? null : normalizeLocation(locationCode));
        if ((warehouseId != null && !statusDAO.existsWarehouse(idParams(tenantId, warehouseId)))
                || !statusDAO.existsMaterial(idParams(tenantId, materialId))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "창고 또는 품목을 찾을 수 없습니다.");
        }
        BigDecimal balance = statusDAO.selectLedgerBalance(params);
        if (balance == null) {
            balance = BigDecimal.ZERO;
        }
        params.put("limitRows", Integer.valueOf(LEDGER_MAX_ROWS + 1));
        List<StockLedgerRowVO> latestFirst = statusDAO.selectLedgerRows(params);
        boolean truncated = latestFirst.size() > LEDGER_MAX_ROWS;
        if (truncated) {
            latestFirst = new ArrayList<StockLedgerRowVO>(latestFirst.subList(0, LEDGER_MAX_ROWS));
        }
        List<StockLedgerRowVO> rows = new ArrayList<StockLedgerRowVO>(latestFirst);
        Collections.reverse(rows);
        BigDecimal shown = BigDecimal.ZERO;
        for (StockLedgerRowVO row : rows) {
            BigDecimal qty = row.getIoQty() == null ? BigDecimal.ZERO : row.getIoQty();
            int sign = row.getIoSign() == null ? 0 : row.getIoSign().intValue();
            row.setSignedQty(sign < 0 ? qty.negate() : qty);
            shown = shown.add(row.getSignedQty());
            row.setIoTypeName(ioTypeName(row.getIoType()));
        }
        // 절단되면 보이는 구간 앞의 합계(= 전체 − 보이는 합)에서 누적을 시작한다.
        BigDecimal running = balance.subtract(shown);
        for (StockLedgerRowVO row : rows) {
            running = running.add(row.getSignedQty());
            row.setRunningQty(running);
        }
        StockLedgerResultVO result = new StockLedgerResultVO();
        result.setRows(rows);
        result.setBalanceQty(balance);
        result.setTruncated(truncated);
        return result;
    }

    /** 소비기한 상태. 소비기한이 없으면 NONE, 기준일 이전이면 EXPIRED, 기준일~기준일+nearDays이면 NEAR. */
    static String expireStatus(LocalDate expireDt, LocalDate today, int nearDays) {
        if (expireDt == null) {
            return "NONE";
        }
        if (expireDt.isBefore(today)) {
            return "EXPIRED";
        }
        if (!expireDt.isAfter(today.plusDays(nearDays))) {
            return "NEAR";
        }
        return "NORMAL";
    }

    static String ioTypeName(String ioType) {
        if (ioType == null) {
            return "";
        }
        switch (ioType) {
            case "OPENING":
                return "기초재고";
            case "PURCHASE_RECEIPT":
                return "구매입고";
            case "PURCHASE_OUTBOUND":
                return "구매출고";
            case "TRANSFER_IN":
                return "이동입고";
            case "TRANSFER_OUT":
                return "이동출고";
            case "ADJUST_IN":
                return "조정증가";
            case "ADJUST_OUT":
                return "조정감소";
            case "RETURN_OUT":
                return "반품출고";
            default:
                return ioType;
        }
    }

    private static BigDecimal zeroIfNull(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }

    private Map<String, Object> tenantParams(Long tenantId) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        return params;
    }

    private Map<String, Object> idParams(Long tenantId, Long id) {
        Map<String, Object> params = tenantParams(tenantId);
        params.put("id", id);
        return params;
    }

    private void requireTenant(Long tenantId) {
        if (tenantId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }

    private String normalize(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }

    private String normalizeLocation(String value) {
        return value == null ? null : value.trim();
    }

    private String limited(String value, String label) {
        String normalized = normalize(value);
        if (normalized != null && normalized.length() > KEYWORD_MAX_LENGTH) {
            throw badRequest(label + "는 " + KEYWORD_MAX_LENGTH + "자 이하로 입력해 주세요.");
        }
        return normalized;
    }

    private LocalDate parseDate(String value, String label) {
        String normalized = normalize(value);
        if (normalized == null) {
            return null;
        }
        try {
            return LocalDate.parse(normalized);
        } catch (DateTimeParseException e) {
            throw badRequest(label + " 형식이 올바르지 않습니다.");
        }
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
