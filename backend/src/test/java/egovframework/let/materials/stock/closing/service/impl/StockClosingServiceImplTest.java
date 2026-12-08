package egovframework.let.materials.stock.closing.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.materials.stock.closing.domain.model.StockClosingSaveRequestVO;
import egovframework.let.materials.stock.closing.domain.model.StockClosingVO;
import egovframework.let.materials.stock.closing.domain.repository.StockClosingDAO;
import egovframework.let.system.policies.service.SystemPolicyService;

/** 재고입출마감 서비스. 사양서 20261207_008 2절·4절. */
class StockClosingServiceImplTest {

    private static final Long TENANT = 1L;

    private StockClosingDAO dao;
    private SystemPolicyService policy;
    private StockClosingServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        dao = mock(StockClosingDAO.class);
        policy = mock(SystemPolicyService.class);
        service = new StockClosingServiceImpl(dao, policy);
        when(policy.getStockClosingType(TENANT)).thenReturn("month");
        when(dao.insertClosing(anyMap())).thenReturn(9L);
    }

    @Test
    void closingDateIsComputedFromDayMonthAndYearInput() {
        assertThat(StockClosingServiceImpl.computeClosingDate("day", "2026-12-05")).isEqualTo(LocalDate.of(2026, 12, 5));
        assertThat(StockClosingServiceImpl.computeClosingDate("month", "2026-11")).isEqualTo(LocalDate.of(2026, 11, 30));
        assertThat(StockClosingServiceImpl.computeClosingDate("month", "2028-02")).isEqualTo(LocalDate.of(2028, 2, 29));
        assertThat(StockClosingServiceImpl.computeClosingDate("month", "2026-02")).isEqualTo(LocalDate.of(2026, 2, 28));
        assertThat(StockClosingServiceImpl.computeClosingDate("year", "2026")).isEqualTo(LocalDate.of(2026, 12, 31));
    }

    @Test
    void inputThatDoesNotMatchThePolicyTypeIsRejected() {
        assertBadRequest(() -> StockClosingServiceImpl.computeClosingDate("month", "2026-11-30"));
        assertBadRequest(() -> StockClosingServiceImpl.computeClosingDate("month", "2026-13"));
        assertBadRequest(() -> StockClosingServiceImpl.computeClosingDate("day", "2026-11"));
        assertBadRequest(() -> StockClosingServiceImpl.computeClosingDate("day", "2026-02-30"));
        assertBadRequest(() -> StockClosingServiceImpl.computeClosingDate("year", "2026-12"));
        assertBadRequest(() -> StockClosingServiceImpl.computeClosingDate("year", ""));
    }

    @Test
    void closeStoresPolicyTypeInputAndComputedDate() throws Exception {
        StockClosingVO saved = new StockClosingVO();
        saved.setClosingId(9L);
        saved.setActionType("CLOSE");
        when(dao.selectLatest(TENANT)).thenReturn(saved);

        StockClosingSaveRequestVO request = new StockClosingSaveRequestVO();
        request.setClosingValue(" 2026-11 ");
        request.setRemark("  11월 마감 ");
        assertThat(service.close(TENANT, "admin", request).getClosingId()).isEqualTo(9L);

        verify(dao).insertClosing(argThat(p -> "CLOSE".equals(p.get("actionType")) && "month".equals(p.get("closingType"))
                && "2026-11".equals(p.get("closingValue")) && LocalDate.of(2026, 11, 30).equals(p.get("closingDt"))
                && "11월 마감".equals(p.get("remark")) && "admin".equals(p.get("actorId"))));
    }

    @Test
    void closeRejectsBadInputAndWritesNothing() throws Exception {
        StockClosingSaveRequestVO request = new StockClosingSaveRequestVO();
        request.setClosingValue("2026-11-30");
        assertBadRequest(() -> service.close(TENANT, "admin", request));
        assertBadRequest(() -> service.close(TENANT, "admin", null));
        verify(dao, never()).insertClosing(anyMap());
    }

    @Test
    void releaseNeedsAnActiveClosingAndAddsAReleaseRow() throws Exception {
        StockClosingVO released = new StockClosingVO();
        released.setClosingId(8L);
        released.setActionType("RELEASE");
        when(dao.selectLatest(TENANT)).thenReturn(released);
        assertThatThrownBy(() -> service.release(TENANT, "admin")).isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatus()).isEqualTo(HttpStatus.CONFLICT));
        verify(dao, never()).insertClosing(anyMap());

        StockClosingVO closed = new StockClosingVO();
        closed.setClosingId(7L);
        closed.setActionType("CLOSE");
        when(dao.selectLatest(TENANT)).thenReturn(closed);
        service.release(TENANT, "admin");
        verify(dao).insertClosing(argThat(p -> "RELEASE".equals(p.get("actionType")) && p.get("closingDt") == null));
    }

    @Test
    void currentClosingIsNullWhenLatestRowIsReleaseOrMissing() throws Exception {
        assertThat(service.getCurrent(TENANT)).isNull();
        StockClosingVO released = new StockClosingVO();
        released.setActionType("RELEASE");
        when(dao.selectLatest(TENANT)).thenReturn(released);
        assertThat(service.getCurrent(TENANT)).isNull();
        StockClosingVO closed = new StockClosingVO();
        closed.setActionType("CLOSE");
        when(dao.selectLatest(TENANT)).thenReturn(closed);
        assertThat(service.getCurrent(TENANT)).isSameAs(closed);
    }

    private static void assertBadRequest(ThrowingRunnable call) {
        assertThatThrownBy(call::run).isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @FunctionalInterface
    private interface ThrowingRunnable {
        void run() throws Exception;
    }
}
