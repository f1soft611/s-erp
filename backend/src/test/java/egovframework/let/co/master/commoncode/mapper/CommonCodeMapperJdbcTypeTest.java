package egovframework.let.co.master.commoncode.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Objects;

import org.junit.jupiter.api.Test;

class CommonCodeMapperJdbcTypeTest {

    @Test
    void postgresGroupMapperBindsNullableParentGroupIdAsBigInt() throws Exception {
        String xml = readResource("egovframework/mapper/let/co/master/commoncode/CommonCodeGroup_SQL_postgresql.xml");

        assertThat(xml).contains("#{parentGroupId, jdbcType=BIGINT}");
        assertThat(xml).contains("tb_common_code_group");
    }

    @Test
    void postgresGroupMapperReadsFiltersAndWritesModuleCd() throws Exception {
        String xml = readResource("egovframework/mapper/let/co/master/commoncode/CommonCodeGroup_SQL_postgresql.xml");

        assertThat(xml).contains("<result property=\"moduleCd\" column=\"module_cd\"/>");
        assertThat(xml).contains("g.module_cd = #{moduleCd}");
        assertThat(xml).contains("module_cd = #{moduleCd, jdbcType=VARCHAR}");
        assertThat(xml).contains("FROM tb_module");
        assertThat(xml).contains("#{moduleCd, jdbcType=VARCHAR},");
    }

    @Test
    void postgresGroupMapperReadsAndWritesCodeLockYn() throws Exception {
        String xml = readResource("egovframework/mapper/let/co/master/commoncode/CommonCodeGroup_SQL_postgresql.xml");

        assertThat(xml).contains("<result property=\"codeLockYn\" column=\"code_lock_yn\"/>");
        assertThat(countOccurrences(xml, "g.code_lock_yn")).isEqualTo(2);
        assertThat(xml).contains("<if test=\"codeLockYn != null\">");
        assertThat(xml).contains("code_lock_yn = #{codeLockYn}");
        assertThat(countOccurrences(xml, "#{codeLockYn}")).isEqualTo(2);
    }

    @Test
    void postgresItemMapperBindsNullableParentItemIdAsBigInt() throws Exception {
        String xml = readResource("egovframework/mapper/let/co/master/commoncode/CommonCodeItem_SQL_postgresql.xml");

        assertThat(xml).contains("#{parentItemId, jdbcType=BIGINT}");
        assertThat(xml).contains("tb_common_code_item");
    }

    @Test
    void postgresIdSequenceMapperUsesAtomicUpsertWithoutTenantId() throws Exception {
        String xml = readResource("egovframework/mapper/let/common/idsequence/IdSequence_SQL_postgresql.xml");

        assertThat(xml).contains("INSERT INTO tb_id_sequence");
        assertThat(xml).contains("ON CONFLICT (generator_key, scope_key_1, scope_key_2)");
        assertThat(xml).contains("RETURNING last_issued_value");
        assertThat(xml).doesNotContain("tenant_id");
    }

    private int countOccurrences(String text, String token) {
        int count = 0;
        int index = text.indexOf(token);
        while (index >= 0) {
            count++;
            index = text.indexOf(token, index + token.length());
        }
        return count;
    }

    private String readResource(String path) throws IOException {
        try (InputStream stream = getClass().getClassLoader().getResourceAsStream(path)) {
            assertThat(stream).isNotNull();
            return readFully(stream);
        }
    }

    private String readFully(InputStream stream) throws IOException {
        byte[] buffer = new byte[4096];
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        int read;

        while ((read = Objects.requireNonNull(stream).read(buffer)) != -1) {
            output.write(buffer, 0, read);
        }

        return output.toString(StandardCharsets.UTF_8.name());
    }
}
