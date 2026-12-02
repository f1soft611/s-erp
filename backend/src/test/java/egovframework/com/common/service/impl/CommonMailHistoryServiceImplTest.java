package egovframework.com.common.service.impl;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.Date;
import java.util.List;

import org.junit.jupiter.api.Test;

import egovframework.com.common.domain.model.CommonMailHistorySearchVO;
import egovframework.com.common.domain.model.CommonMailHistoryVO;
import egovframework.com.common.domain.repository.CommonMailLogDAO;
import egovframework.com.common.service.CommonMailHistoryService.HistoryPage;

class CommonMailHistoryServiceImplTest {

    private CommonMailHistoryVO row(String status, Date linkOpenedAt, Date openedEstAt) {
        CommonMailHistoryVO vo = new CommonMailHistoryVO();
        vo.setStatusCd(status);
        vo.setLinkOpenedAt(linkOpenedAt);
        vo.setOpenedEstAt(openedEstAt);
        return vo;
    }

    @Test
    void receiptStatusCoversTheFourStates() throws Exception {
        final List<CommonMailHistoryVO> rows = new ArrayList<CommonMailHistoryVO>();
        rows.add(row("FAILED", new Date(), new Date()));
        rows.add(row("SENT", new Date(), new Date()));
        rows.add(row("SENT", null, new Date()));
        rows.add(row("SENT", null, null));
        rows.add(row("REQUESTED", null, null));
        CommonMailLogDAO dao = new CommonMailLogDAO() {
            @Override
            public List<CommonMailHistoryVO> selectMailHistoryList(CommonMailHistorySearchVO search) {
                return rows;
            }

            @Override
            public int countMailHistory(CommonMailHistorySearchVO search) {
                return rows.size();
            }
        };

        HistoryPage page = new CommonMailHistoryServiceImpl(dao).list(new CommonMailHistorySearchVO());

        assertThat(page.getTotal()).isEqualTo(5);
        assertThat(page.getItems().get(0).getReceiptStatus()).isEqualTo("FAILED");
        assertThat(page.getItems().get(1).getReceiptStatus()).isEqualTo("LINK_CONFIRMED");
        assertThat(page.getItems().get(2).getReceiptStatus()).isEqualTo("OPENED_ESTIMATED");
        assertThat(page.getItems().get(3).getReceiptStatus()).isEqualTo("UNCONFIRMED");
        assertThat(page.getItems().get(4).getReceiptStatus()).isEqualTo("UNCONFIRMED");
    }

    @Test
    void pagingDefaultsAndLimitsAreNormalised() throws Exception {
        CommonMailHistorySearchVO search = new CommonMailHistorySearchVO();
        assertThat(search.getPageIndex()).isEqualTo(1);
        assertThat(search.getPageUnit()).isEqualTo(20);
        assertThat(search.getOffset()).isEqualTo(0);

        search.setPageIndex(3);
        search.setPageUnit(500);
        assertThat(search.getPageUnit()).isEqualTo(100);
        assertThat(search.getOffset()).isEqualTo(200);

        search.setPageIndex(0);
        search.setPageUnit(0);
        assertThat(search.getPageIndex()).isEqualTo(1);
        assertThat(search.getPageUnit()).isEqualTo(20);
    }

    private CommonMailHistoryServiceImpl serviceWithEmptyResult() {
        return new CommonMailHistoryServiceImpl(new CommonMailLogDAO() {
            @Override
            public List<CommonMailHistoryVO> selectMailHistoryList(CommonMailHistorySearchVO search) {
                return new ArrayList<CommonMailHistoryVO>();
            }

            @Override
            public int countMailHistory(CommonMailHistorySearchVO search) {
                return 0;
            }
        });
    }

    @Test
    void rejectsMalformedOrReversedDatesBeforeTouchingTheDatabase() {
        for (String[] range : new String[][] {{"abc", null}, {null, "2026-13-40"}, {"2026-12-05", "2026-12-01"}}) {
            CommonMailHistorySearchVO search = new CommonMailHistorySearchVO();
            search.setFrom(range[0]);
            search.setTo(range[1]);
            org.assertj.core.api.Assertions.assertThatThrownBy(() -> serviceWithEmptyResult().list(search))
                    .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("조회 기간");
        }

        CommonMailHistorySearchVO ok = new CommonMailHistorySearchVO();
        ok.setFrom("2026-12-01");
        ok.setTo("2026-12-01");
        org.assertj.core.api.Assertions.assertThatCode(() -> serviceWithEmptyResult().list(ok)).doesNotThrowAnyException();
    }

    @Test
    void unpagedQueryRequiresAValidPeriodOfAtMost31Days() {
        CommonMailHistorySearchVO search = new CommonMailHistorySearchVO();
        search.setUnpaged(true);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> serviceWithEmptyResult().list(search))
                .isInstanceOf(IllegalArgumentException.class);
        search.setFrom("2026-11-01");
        search.setTo("2026-12-02");
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> serviceWithEmptyResult().list(search))
                .isInstanceOf(IllegalArgumentException.class);
        search.setTo("2026-12-01");
        org.assertj.core.api.Assertions.assertThatCode(() -> serviceWithEmptyResult().list(search)).doesNotThrowAnyException();
    }

    @Test
    void aHugePageIndexNeverOverflowsTheOffset() {
        CommonMailHistorySearchVO search = new CommonMailHistorySearchVO();
        search.setPageIndex(Integer.MAX_VALUE);
        search.setPageUnit(100);
        assertThat(search.getOffset()).isGreaterThanOrEqualTo(0).isLessThanOrEqualTo(1000000);
    }
}
