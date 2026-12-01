package egovframework.let.system.history.access.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Collections;
import java.util.Date;
import java.util.Objects;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.util.StreamUtils;

import egovframework.let.system.history.access.domain.model.SystemAccessLogRowVO;
import egovframework.let.system.history.access.domain.model.SystemAccessLogSearchVO;
import egovframework.let.system.history.access.domain.repository.SystemAccessLogDAO;
import egovframework.let.system.history.access.service.SystemAccessLogService.AccessLogPage;
import egovframework.let.system.history.access.service.impl.SystemAccessLogServiceImpl;

/** 접속 이력 조회(서비스 검색어 처리, 기간 계산, SQL 정렬) 테스트. */
class SystemAccessLogQueryTest {

    private final SystemAccessLogDAO dao = mock(SystemAccessLogDAO.class);
    private final SystemAccessLogServiceImpl service = newService();

    private SystemAccessLogServiceImpl newService() {
        SystemAccessLogServiceImpl impl = new SystemAccessLogServiceImpl();
        ReflectionTestUtils.setField(impl, "systemAccessLogDAO", dao);
        return impl;
    }

    private SystemAccessLogSearchVO search(String keyword) {
        SystemAccessLogSearchVO vo = new SystemAccessLogSearchVO();
        vo.setTenantId(1L);
        vo.setFrom(LocalDate.of(2026, 11, 1));
        vo.setTo(LocalDate.of(2026, 11, 7));
        vo.setKeyword(keyword);
        return vo;
    }

    private SystemAccessLogSearchVO daoSearch() throws Exception {
        ArgumentCaptor<SystemAccessLogSearchVO> captor = ArgumentCaptor.forClass(SystemAccessLogSearchVO.class);
        verify(dao).selectList(captor.capture());
        return captor.getValue();
    }

    private void stubRows(long total) throws Exception {
        when(dao.selectCount(any(SystemAccessLogSearchVO.class))).thenReturn(total);
        when(dao.selectList(any(SystemAccessLogSearchVO.class)))
                .thenReturn(Collections.singletonList(new SystemAccessLogRowVO()));
    }

    @Test
    void rejectsSearchWithoutTenantSoAllTenantQueryCanNeverRun() throws Exception {
        SystemAccessLogSearchVO vo = search(null);
        vo.setTenantId(null);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.search(vo))
                .isInstanceOf(IllegalArgumentException.class);
        verify(dao, never()).selectCount(any(SystemAccessLogSearchVO.class));
        verify(dao, never()).selectList(any(SystemAccessLogSearchVO.class));
    }

    @Test
    void keywordEscapesLikeWildcards() throws Exception {
        stubRows(1L);
        service.search(search("50%_\\x"));
        assertThat(daoSearch().getKeywordLike()).isEqualTo("50\\%\\_\\\\x");
    }

    @Test
    void blankKeywordIsNotApplied() throws Exception {
        stubRows(1L);
        service.search(search("   "));
        assertThat(daoSearch().getKeywordLike()).isNull();
    }

    @Test
    void toDateIncludesWholeDay() throws Exception {
        stubRows(1L);
        service.search(search(null));
        SystemAccessLogSearchVO vo = daoSearch();
        Date expectedFrom = Date.from(LocalDateTime.of(2026, 11, 1, 0, 0).atZone(ZoneId.systemDefault()).toInstant());
        Date expectedBefore = Date.from(LocalDateTime.of(2026, 11, 8, 0, 0).atZone(ZoneId.systemDefault()).toInstant());
        assertThat(vo.getFromAt()).isEqualTo(expectedFrom);
        assertThat(vo.getToBeforeAt()).isEqualTo(expectedBefore);
    }

    @Test
    void computesOffsetFromPageAndSize() throws Exception {
        stubRows(100L);
        SystemAccessLogSearchVO in = search(null);
        in.setPage(3);
        in.setSize(20);
        AccessLogPage page = service.search(in);
        assertThat(daoSearch().getOffset()).isEqualTo(40);
        assertThat(page.getTotal()).isEqualTo(100L);
        assertThat(page.getItems()).hasSize(1);
    }

    @Test
    void hugePageDoesNotOverflowOffset() throws Exception {
        stubRows(100L);
        SystemAccessLogSearchVO in = search(null);
        in.setPage(Integer.MAX_VALUE);
        in.setSize(100);
        service.search(in);
        assertThat(daoSearch().getOffset()).isGreaterThanOrEqualTo(0);
    }

    @Test
    void skipsListQueryWhenNothingMatches() throws Exception {
        when(dao.selectCount(any(SystemAccessLogSearchVO.class))).thenReturn(0L);
        AccessLogPage page = service.search(search(null));
        assertThat(page.getTotal()).isZero();
        assertThat(page.getItems()).isEmpty();
        verify(dao, never()).selectList(any(SystemAccessLogSearchVO.class));
    }

    @Test
    void ordersByOccurredAtDescThenIdDesc() throws Exception {
        String xml = mapperXml();
        assertThat(xml).doesNotContain("${");
        String list = statement(xml, "selectAccessLogList");
        assertThat(list.replaceAll("\\s+", " ")).contains("ORDER BY occurred_at DESC, access_log_id DESC")
                .contains("LIMIT #{size} OFFSET #{offset}").contains("refid=\"accessLogWhere\"");
        String count = statement(xml, "selectAccessLogCount");
        assertThat(count).contains("COUNT(*)").contains("refid=\"accessLogWhere\"");
        // 공통 조건: 기간은 [from, to다음날) 반개구간, 테넌트는 항상 필수(<if> 없이 무조건 적용),
        // LIKE 는 ESCAPE, 모두 바인딩 파라미터
        String where = xml.substring(xml.indexOf("<sql id=\"accessLogWhere\">"), xml.indexOf("</sql>"));
        assertThat(where).contains("occurred_at &gt;= #{fromAt}").contains("occurred_at &lt; #{toBeforeAt}")
                .contains("tenant_id = #{tenantId}").doesNotContain("tenantId != null")
                .contains("ESCAPE '\\'").contains("#{keywordLike}");
    }

    private String statement(String xml, String id) {
        java.util.regex.Matcher m = java.util.regex.Pattern
                .compile("<select\\s+id=\"" + id + "\"[^>]*>(.*?)</select>", java.util.regex.Pattern.DOTALL).matcher(xml);
        assertThat(m.find()).as(id).isTrue();
        return m.group(1);
    }

    private String mapperXml() throws Exception {
        try (InputStream stream = getClass().getClassLoader().getResourceAsStream(
                "egovframework/mapper/let/system/history/access/EgovSystemAccessLog_SQL_postgresql.xml")) {
            return StreamUtils.copyToString(Objects.requireNonNull(stream, "mapper"), StandardCharsets.UTF_8);
        }
    }
}
