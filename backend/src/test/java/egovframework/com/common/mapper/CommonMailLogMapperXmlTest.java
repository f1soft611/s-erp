package egovframework.com.common.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.util.HashMap;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.io.Resources;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;

class CommonMailLogMapperXmlTest {

    private static final String RESOURCE = "egovframework/mapper/com/common/CommonMailLog_SQL_postgresql.xml";

    private Configuration parse() throws Exception {
        Configuration configuration = new Configuration();
        try (InputStream in = Resources.getResourceAsStream(RESOURCE)) {
            new XMLMapperBuilder(in, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
        return configuration;
    }

    private String sql(String id) throws Exception {
        return parse().getMappedStatement("CommonMailLogDAO." + id).getBoundSql(new HashMap<String, Object>()).getSql()
                .replaceAll("\\s+", " ");
    }

    @Test
    void receiptIsConfirmedOnlyByASuccessfulCodeEntryNotByMerelyOpeningTheLink() throws Exception {
        String sql = sql("selectMailHistoryList");
        assertThat(sql).contains("a.event_cd = 'CODE_OK'").doesNotContain("LINK_OPEN");
    }

    @Test
    void recentDuplicateCountLooksAtTheSameShareRecipientAndLiveStatusesWithinTheWindow() throws Exception {
        String sql = sql("countRecentMails");
        assertThat(sql).contains("share_id = ?").contains("lower(recipient_email) = lower(?)")
                .contains("status_cd IN ('REQUESTED', 'SENT')").contains("INTERVAL '1 minute'");
    }
}
