package egovframework.let.materials.calendar.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.Reader;
import java.util.HashMap;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.io.Resources;
import org.apache.ibatis.mapping.BoundSql;
import org.apache.ibatis.mapping.MappedStatement;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import egovframework.let.materials.calendar.domain.model.PurchaseCalendarSearchVO;

/** SalesCalendarMapperTest와 같은 방식: DB 없이 XML을 파싱해 바인딩된 SQL 문자열 계약만 검사한다. */
class PurchaseCalendarMapperTest {
    private static final String RESOURCE =
            "egovframework/mapper/let/materials/calendar/EgovPurchaseCalendar_SQL_postgresql.xml";
    private Configuration configuration;

    @BeforeEach
    void setUp() throws Exception {
        configuration = new Configuration();
        try (Reader reader = Resources.getResourceAsReader(RESOURCE)) {
            new XMLMapperBuilder(reader, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
    }

    private String boundSql(String statementId, Object param) {
        MappedStatement statement = configuration.getMappedStatement("PurchaseCalendarDAO." + statementId);
        BoundSql boundSql = statement.getBoundSql(param);
        return boundSql.getSql();
    }

    @Test
    void selectEvents는_테넌트_스코프와_팬아웃없는_서브쿼리_집계를_쓴다() {
        PurchaseCalendarSearchVO search = new PurchaseCalendarSearchVO();
        search.setTenantId(1L);
        search.setStartDate("2026-12-01");
        search.setEndDate("2026-12-31");
        String sql = boundSql("selectEvents", search);

        assertThat(sql).contains("tb_purchase_order_dt").contains("tb_purchase_order_hd");
        assertThat(sql).contains("tenant_id");
        // 가입고/검사/입고 집계는 메인 FROM에 직접 JOIN하지 않고 서브쿼리로만 연결한다(팬아웃 방지).
        assertThat(sql).doesNotContain("JOIN tb_purchase_arrival_dt ad\n");
        assertThat(sql).contains("GROUP BY").contains("purchase_order_detail_id");
        // SQL 인젝션 취약 ${} 미사용.
        assertThat(sql).doesNotContain("${");
    }

    @Test
    void selectEvents는_가입고수량_공식이_발주현황과_동일하다() {
        PurchaseCalendarSearchVO search = new PurchaseCalendarSearchVO();
        search.setTenantId(1L);
        search.setStartDate("2026-12-01");
        search.setEndDate("2026-12-31");
        String sql = boundSql("selectEvents", search);

        assertThat(sql).contains("SUM(ad.arrival_qty)");
        assertThat(sql).contains("tb_quality_inspection_dt fd");
        assertThat(sql).contains("SUM(fd.fail_qty)");
    }

    @Test
    void selectLinkedReceipts는_closing_month로_마감여부를_판정한다() {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", 1L);
        params.put("eventId", 10L);
        String sql = boundSql("selectLinkedReceipts", params);

        assertThat(sql).contains("closing_month");
        assertThat(sql).contains("purchase_order_detail_id");
    }

    @Test
    void selectRecentMovements는_역분개_행을_제외한다() {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", 1L);
        params.put("materialId", 1L);
        params.put("ioType", "PURCHASE_RECEIPT");
        params.put("ioSign", (short) 1);
        params.put("limit", 5);
        String sql = boundSql("selectRecentMovements", params);

        assertThat(sql).contains("tb_stock_ledger");
        assertThat(sql).contains("reverse_ledger_id IS NULL");
        assertThat(sql).doesNotContain("${");
    }
}
