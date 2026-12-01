package egovframework.com.common.service;

import java.util.List;

import egovframework.com.common.domain.model.CommonMailHistorySearchVO;
import egovframework.com.common.domain.model.CommonMailHistoryVO;

public interface CommonMailHistoryService {

    class HistoryPage {
        private final List<CommonMailHistoryVO> items;
        private final int total;

        public HistoryPage(List<CommonMailHistoryVO> items, int total) {
            this.items = items;
            this.total = total;
        }

        public List<CommonMailHistoryVO> getItems() { return items; }
        public int getTotal() { return total; }
    }

    /** 테넌트 범위 메일 발송 이력과 수신 여부(receiptStatus)를 돌려준다. */
    HistoryPage list(CommonMailHistorySearchVO search) throws Exception;
}
