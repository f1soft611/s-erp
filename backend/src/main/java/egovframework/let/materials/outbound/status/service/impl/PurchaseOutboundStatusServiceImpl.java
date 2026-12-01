package egovframework.let.materials.outbound.status.service.impl;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.materials.outbound.status.domain.model.PurchaseOutboundHistoryVO;
import egovframework.let.materials.outbound.status.domain.model.PurchaseOutboundStatusSearchVO;
import egovframework.let.materials.outbound.status.domain.model.PurchaseOutboundStatusVO;
import egovframework.let.materials.outbound.status.domain.repository.PurchaseOutboundStatusDAO;
import egovframework.let.materials.outbound.status.service.PurchaseOutboundStatusService;

/**
 * 출고의뢰별출고현황 검색 조건을 검증·정규화하고 조회하는 서비스 구현 클래스.
 *
 * @author S-ERP
 * @since 2026.11.24
 * @version 1.0
 */
@Service("purchaseOutboundStatusService")
public class PurchaseOutboundStatusServiceImpl extends EgovAbstractServiceImpl
        implements PurchaseOutboundStatusService {

    private final PurchaseOutboundStatusDAO purchaseOutboundStatusDAO;

    public PurchaseOutboundStatusServiceImpl(PurchaseOutboundStatusDAO purchaseOutboundStatusDAO) {
        this.purchaseOutboundStatusDAO = purchaseOutboundStatusDAO;
    }

    @Override
    public List<PurchaseOutboundStatusVO> selectOutboundStatusList(Long tenantId,
            PurchaseOutboundStatusSearchVO search) throws Exception {
        PurchaseOutboundStatusSearchVO condition = search == null ? new PurchaseOutboundStatusSearchVO() : search;
        LocalDate from = date(condition.getRequestDtFrom());
        LocalDate to = date(condition.getRequestDtTo());
        if (from == null || to == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "의뢰일 기간을 입력해 주세요.");
        }
        if (from.isAfter(to)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "시작일이 종료일보다 늦습니다.");
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("requestDtFrom", from.toString());
        params.put("requestDtTo", to.toString());
        params.put("keyword", text(condition.getKeyword()));
        params.put("requestNo", text(condition.getRequestNo()));
        params.put("requesterKeyword", text(condition.getRequesterKeyword()));
        params.put("materialKeyword", text(condition.getMaterialKeyword()));
        params.put("status", status(condition.getStatus()));
        params.put("progress", progress(condition.getProgress()));
        return purchaseOutboundStatusDAO.selectOutboundStatusList(params);
    }

    @Override
    public List<PurchaseOutboundHistoryVO> selectOutboundHistory(Long tenantId, Long purchaseOutboundRequestId)
            throws Exception {
        if (purchaseOutboundRequestId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "출고의뢰를 지정해 주세요.");
        }
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("purchaseOutboundRequestId", purchaseOutboundRequestId);
        return purchaseOutboundStatusDAO.selectOutboundHistory(params);
    }

    /** 비우면 정상만 조회한다. 현황 화면의 공통 규칙(정상 기본/취소/전체). */
    private String status(String value) {
        String text = text(value);
        if (text == null) {
            return "ACTIVE";
        }
        if (!"ACTIVE".equals(text) && !"CANCELED".equals(text) && !"ALL".equals(text)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "상태 조회 값이 올바르지 않습니다.");
        }
        return text;
    }

    private String progress(String value) {
        String text = text(value);
        if (text == null || "ALL".equals(text)) {
            return null;
        }
        if (!"NONE".equals(text) && !"PARTIAL".equals(text) && !"DONE".equals(text)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "출고 진행 값이 올바르지 않습니다.");
        }
        return text;
    }

    private LocalDate date(String value) {
        String text = text(value);
        if (text == null) {
            return null;
        }
        try {
            return LocalDate.parse(text);
        } catch (DateTimeParseException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "날짜 형식이 올바르지 않습니다.");
        }
    }

    private String text(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }
}
