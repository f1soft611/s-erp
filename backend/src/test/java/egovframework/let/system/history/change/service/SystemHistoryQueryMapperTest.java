package egovframework.let.system.history.change.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;

import egovframework.com.common.domain.model.CommonMailHistorySearchVO;
import egovframework.let.system.history.change.domain.model.SystemChangeHistorySearchVO;

class SystemHistoryQueryMapperTest {

    private Configuration mapper(String path) throws Exception {
        Configuration config = new Configuration();
        try (InputStream input = getClass().getClassLoader().getResourceAsStream(path)) {
            new XMLMapperBuilder(input, config, path, config.getSqlFragments()).parse();
        }
        return config;
    }

    private String sql(Configuration config, String statement, Object query) {
        return config.getMappedStatement(statement).getBoundSql(query).getSql().replaceAll("\\s+", " ");
    }

    @Test
    void historyQueriesExplicitlyMapResolvedChangedByNameAndLoginId() throws Exception {
        Configuration config = mapper("egovframework/mapper/let/system/history/change/EgovSystemChangeHistory_SQL_postgresql.xml");

        assertThat(config.getResultMapNames()).contains("SystemChangeHistoryDAO.changeHistoryRowMap");
        assertThat(config.getMappedStatement("SystemChangeHistoryDAO.selectChangeHistoryList")
                .getResultMaps()).extracting(resultMap -> resultMap.getId())
                .containsExactly("SystemChangeHistoryDAO.changeHistoryRowMap");
        assertThat(config.getMappedStatement("SystemChangeHistoryDAO.selectDocumentHistoryList")
                .getResultMaps()).extracting(resultMap -> resultMap.getId())
                .containsExactly("SystemChangeHistoryDAO.changeHistoryRowMap");
        assertThat(config.getResultMap("SystemChangeHistoryDAO.changeHistoryRowMap").getResultMappings())
                .extracting(mapping -> mapping.getProperty())
                .contains("changedByNm", "changedByLoginId");
        String query = sql(config, "SystemChangeHistoryDAO.selectDocumentHistoryList",
                new SystemChangeHistorySearchVO());
        assertThat(query).contains("AS \"changedByNm\"", "AS \"changedByLoginId\"",
                "la.login_code = h.changed_by", "u.user_id::text = h.changed_by");
    }

    @Test
    void changeQueryFiltersBeforeRankingAndPagesOnlyWhenRequested() throws Exception {
        Configuration config = mapper("egovframework/mapper/let/system/history/change/EgovSystemChangeHistory_SQL_postgresql.xml");
        SystemChangeHistorySearchVO query = new SystemChangeHistorySearchVO();
        query.setUnpaged(true);
        query.setRecentOnly(true);
        String list = sql(config, "SystemChangeHistoryDAO.selectChangeHistoryList", query);
        String count = sql(config, "SystemChangeHistoryDAO.selectChangeHistoryCount", query);
        assertThat(list).contains("PARTITION BY h.module_cd, h.doc_type, NULLIF(h.doc_no, '')")
                .contains("h.doc_id END, h.changed_by")
                .contains("u.user_id::text = h.changed_by")
                .contains("ORDER BY CASE WHEN u.user_id::text = h.changed_by THEN 0 ELSE 1 END")
                .contains("ORDER BY h.changed_at DESC, h.change_history_id DESC")
                .contains("h.tenant_id = ?", "WHERE h.change_rank = 1")
                .doesNotContain("LIMIT ? OFFSET ?");
        assertThat(count).contains("h.tenant_id = ?", "WHERE h.change_rank = 1");
        query.setUnpaged(false);
        query.setRecentOnly(false);
        assertThat(sql(config, "SystemChangeHistoryDAO.selectChangeHistoryList", query))
                .contains("LIMIT ? OFFSET ?").doesNotContain("WHERE h.change_rank = 1");
    }

    @Test
    void mailQueryKeepsDefaultPagingAndAllowsUnpaged() throws Exception {
        Configuration config = mapper("egovframework/mapper/com/common/CommonMailLog_SQL_postgresql.xml");
        CommonMailHistorySearchVO query = new CommonMailHistorySearchVO();
        assertThat(sql(config, "CommonMailLogDAO.selectMailHistoryList", query)).contains("LIMIT ? OFFSET ?");
        query.setUnpaged(true);
        assertThat(sql(config, "CommonMailLogDAO.selectMailHistoryList", query))
                .contains("m.tenant_id = ?").doesNotContain("LIMIT ? OFFSET ?");
    }
}
