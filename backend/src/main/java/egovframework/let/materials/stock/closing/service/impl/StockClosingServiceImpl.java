package egovframework.let.materials.stock.closing.service.impl;

import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.materials.stock.closing.domain.model.StockClosingSaveRequestVO;
import egovframework.let.materials.stock.closing.domain.model.StockClosingVO;
import egovframework.let.materials.stock.closing.domain.repository.StockClosingDAO;
import egovframework.let.materials.stock.closing.service.StockClosingService;
import egovframework.let.system.policies.service.SystemPolicyService;

/**
 * 재고입출마감 서비스 구현. 마감 기준은 정책 STOCK_CLOSING_TYPE이 정하고, 마감일은 입력 값에서 서버가 계산한다.
 * 이력은 추가만 하며(수정·삭제 없음) 최신 행이 현재 마감이다.
 *
 * @author S-ERP
 * @since 2026.12.07
 * @version 1.0
 */
@Service("stockClosingService")
public class StockClosingServiceImpl extends EgovAbstractServiceImpl implements StockClosingService {

    static final int HISTORY_LIMIT = 50;
    private static final int REMARK_MAX_LENGTH = 500;
    private static final Pattern DAY_PATTERN = Pattern.compile("^\\d{4}-\\d{2}-\\d{2}$");
    private static final Pattern MONTH_PATTERN = Pattern.compile("^\\d{4}-\\d{2}$");
    private static final Pattern YEAR_PATTERN = Pattern.compile("^\\d{4}$");

    private final StockClosingDAO closingDAO;
    private final SystemPolicyService systemPolicyService;

    public StockClosingServiceImpl(StockClosingDAO closingDAO, SystemPolicyService systemPolicyService) {
        this.closingDAO = closingDAO;
        this.systemPolicyService = systemPolicyService;
    }

    @Override
    public String getClosingType(Long tenantId) throws Exception {
        requireTenant(tenantId);
        return systemPolicyService.getStockClosingType(tenantId);
    }

    @Override
    public StockClosingVO getCurrent(Long tenantId) throws Exception {
        requireTenant(tenantId);
        StockClosingVO latest = closingDAO.selectLatest(tenantId);
        return latest == null || !"CLOSE".equals(latest.getActionType()) ? null : latest;
    }

    @Override
    public List<StockClosingVO> listHistory(Long tenantId) throws Exception {
        requireTenant(tenantId);
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("limit", HISTORY_LIMIT);
        List<StockClosingVO> rows = closingDAO.selectHistory(params);
        return rows == null ? Collections.<StockClosingVO>emptyList() : rows;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public StockClosingVO close(Long tenantId, String userId, StockClosingSaveRequestVO request) throws Exception {
        requireTenant(tenantId);
        String actor = requireActor(userId);
        String type = systemPolicyService.getStockClosingType(tenantId);
        String value = request == null || request.getClosingValue() == null ? "" : request.getClosingValue().trim();
        LocalDate closingDt = computeClosingDate(type, value);
        String remark = normalizeRemark(request == null ? null : request.getRemark());

        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("actionType", "CLOSE");
        params.put("closingType", type);
        params.put("closingValue", value);
        params.put("closingDt", closingDt);
        params.put("remark", remark);
        params.put("actorId", actor);
        return reload(tenantId, closingDAO.insertClosing(params));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public StockClosingVO release(Long tenantId, String userId) throws Exception {
        requireTenant(tenantId);
        String actor = requireActor(userId);
        if (getCurrent(tenantId) == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "해제할 재고마감이 없습니다.");
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("actionType", "RELEASE");
        params.put("actorId", actor);
        return reload(tenantId, closingDAO.insertClosing(params));
    }

    private StockClosingVO reload(Long tenantId, Long closingId) throws Exception {
        StockClosingVO latest = closingDAO.selectLatest(tenantId);
        if (latest == null || !closingId.equals(latest.getClosingId())) {
            // 동시에 다른 마감 처리가 끼어든 경우에도 방금 기록한 행 기준으로 응답할 수 있게 한다.
            StockClosingVO own = new StockClosingVO();
            own.setClosingId(closingId);
            return own;
        }
        return latest;
    }

    /** 정책 기준(day/month/year)에 맞는 입력에서 제한 기준일(포함)을 계산한다. 형식이 맞지 않으면 400. */
    static LocalDate computeClosingDate(String type, String value) {
        try {
            if ("day".equals(type)) {
                if (DAY_PATTERN.matcher(value).matches()) {
                    return LocalDate.parse(value);
                }
                throw badRequest("일마감은 날짜(yyyy-MM-dd)를 입력해야 합니다.");
            }
            if ("year".equals(type)) {
                if (YEAR_PATTERN.matcher(value).matches()) {
                    return LocalDate.of(Integer.parseInt(value), 12, 31);
                }
                throw badRequest("년마감은 년도(yyyy)를 입력해야 합니다.");
            }
            if (MONTH_PATTERN.matcher(value).matches()) {
                return YearMonth.parse(value).atEndOfMonth();
            }
            throw badRequest("월마감은 월(yyyy-MM)을 입력해야 합니다.");
        } catch (DateTimeException ex) {
            throw badRequest("마감 일자가 올바르지 않습니다.");
        }
    }

    private static String normalizeRemark(String remark) {
        String value = remark == null ? "" : remark.trim();
        if (value.length() > REMARK_MAX_LENGTH) {
            throw badRequest("비고는 500자 이하여야 합니다.");
        }
        return value.isEmpty() ? null : value;
    }

    private static void requireTenant(Long tenantId) {
        if (tenantId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }

    private static String requireActor(String userId) {
        String actor = userId == null ? "" : userId.trim();
        if (actor.isEmpty() || actor.length() > 100) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
        return actor;
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
