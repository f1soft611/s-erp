package egovframework.com.common.service.impl;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.List;

import org.springframework.stereotype.Service;

import egovframework.com.common.domain.model.CommonMailHistorySearchVO;
import egovframework.com.common.domain.model.CommonMailHistoryVO;
import egovframework.com.common.domain.repository.CommonMailLogDAO;
import egovframework.com.common.service.CommonMailHistoryService;

@Service("commonMailHistoryService")
public class CommonMailHistoryServiceImpl implements CommonMailHistoryService {

    private final CommonMailLogDAO mailLogDAO;

    public CommonMailHistoryServiceImpl(CommonMailLogDAO mailLogDAO) {
        this.mailLogDAO = mailLogDAO;
    }

    @Override
    public HistoryPage list(CommonMailHistorySearchVO search) throws Exception {
        validatePeriod(search);
        List<CommonMailHistoryVO> items = mailLogDAO.selectMailHistoryList(search);
        for (CommonMailHistoryVO item : items) {
            item.setReceiptStatus(receiptStatusOf(item));
        }
        return new HistoryPage(items, mailLogDAO.countMailHistory(search));
    }

    /** 조회 기간은 yyyy-MM-dd 이고 시작일이 종료일보다 늦으면 안 된다. 잘못된 입력이 DB 오류(500)로 번지지 않게 먼저 막는다. */
    private static void validatePeriod(CommonMailHistorySearchVO search) {
        LocalDate from = parseDate(search.getFrom());
        LocalDate to = parseDate(search.getTo());
        if (search.isUnpaged() && (from == null || to == null)) {
            throw new IllegalArgumentException("조회 기간의 시작일과 종료일을 모두 입력해 주세요.");
        }
        if (from != null && to != null && from.isAfter(to)) {
            throw new IllegalArgumentException("조회 기간의 시작일이 종료일보다 늦을 수 없습니다.");
        }
        if (search.isUnpaged() && ChronoUnit.DAYS.between(from, to) > 30) {
            throw new IllegalArgumentException("조회 기간은 최대 31일까지 선택할 수 있습니다.");
        }
    }

    private static LocalDate parseDate(String value) {
        if (value == null) {
            return null;
        }
        try {
            return LocalDate.parse(value);
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("조회 기간 형식이 올바르지 않습니다. (yyyy-MM-dd)");
        }
    }

    static String receiptStatusOf(CommonMailHistoryVO item) {
        if ("FAILED".equals(item.getStatusCd())) {
            return "FAILED";
        }
        if (item.getLinkOpenedAt() != null) {
            return "LINK_CONFIRMED";
        }
        if (item.getOpenedEstAt() != null) {
            return "OPENED_ESTIMATED";
        }
        return "UNCONFIRMED";
    }
}
