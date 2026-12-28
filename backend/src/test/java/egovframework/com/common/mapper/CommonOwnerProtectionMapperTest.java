package egovframework.com.common.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.util.HashMap;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.io.Resources;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;

class CommonOwnerProtectionMapperTest {

    @Test
    void idOnlyCommentMutationsExcludeApprovalAndWorkspace() throws Exception {
        Configuration c = parse("egovframework/mapper/com/common/CommonComment_SQL_postgresql.xml", "CommonCommentDAO");
        for (String id : new String[] {"updateCommonComment", "softDeleteCommonComment"}) {
            String sql = c.getMappedStatement("CommonCommentDAO." + id).getBoundSql(new HashMap<String, Object>()).getSql();
            assertThat(sql).as(id).contains("NOT IN ('APPROVAL', 'WORKSPACE')");
        }
    }

    @Test
    void idOnlyFileQueriesExcludeApprovalAndWorkspace() throws Exception {
        Configuration c = parse("egovframework/mapper/com/common/CommonFile_SQL_postgresql.xml", "CommonFileDAO");
        for (String id : new String[] {"selectCommonFileByIdExcludingApproval", "softDeleteCommonFileExcludingApproval"}) {
            String sql = c.getMappedStatement("CommonFileDAO." + id).getBoundSql(new HashMap<String, Object>()).getSql();
            assertThat(sql).as(id).contains("'WORKSPACE'", "'WORKSPACE_COMMENT'", "'APPROVAL_COMMENT'",
                    "'DIRECT_MESSAGE'");
        }
    }

    private Configuration parse(String resource, String namespace) throws Exception {
        Configuration configuration = new Configuration();
        try (InputStream in = Resources.getResourceAsStream(resource)) {
            new XMLMapperBuilder(in, configuration, resource, configuration.getSqlFragments()).parse();
        }
        return configuration;
    }
}
