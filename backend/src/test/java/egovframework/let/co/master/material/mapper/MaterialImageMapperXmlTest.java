package egovframework.let.co.master.material.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.mapping.BoundSql;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;
import org.springframework.util.StreamUtils;

/** 이미지 바이너리가 품목 목록 조회로 새어 나가지 않고, 이미지 쿼리가 항상 테넌트·품목으로 제한되는지 확인한다. */
class MaterialImageMapperXmlTest {
    private static final String BASE = "egovframework/mapper/let/co/master/material/";

    private static String read(String name) throws Exception {
        try (InputStream stream = MaterialImageMapperXmlTest.class.getClassLoader().getResourceAsStream(BASE + name)) {
            assertThat(stream).isNotNull();
            return StreamUtils.copyToString(stream, StandardCharsets.UTF_8);
        }
    }

    private static Configuration parseImageMapper() throws Exception {
        Configuration configuration = new Configuration();
        String resource = BASE + "MaterialImage_SQL_postgresql.xml";
        try (InputStream stream = MaterialImageMapperXmlTest.class.getClassLoader().getResourceAsStream(resource)) {
            assertThat(stream).isNotNull();
            new XMLMapperBuilder(stream, configuration, resource, configuration.getSqlFragments()).parse();
        }
        return configuration;
    }

    private static String sql(Configuration configuration, String id) {
        BoundSql bound = configuration.getMappedStatement("MaterialImageDAO." + id).getBoundSql(Collections.emptyMap());
        return bound.getSql().replaceAll("\\s+", " ").trim();
    }

    @Test
    void materialListMapperOnlyCountsImagesAndNeverReadsImageData() throws Exception {
        String materialMapper = read("MaterialInfo_SQL_postgresql.xml");
        assertThat(materialMapper).doesNotContain("image_data").contains("AS image_count");
    }

    @Test
    void metadataQueriesDoNotSelectImageData() throws Exception {
        Configuration configuration = parseImageMapper();
        assertThat(sql(configuration, "selectImages")).doesNotContain("image_data").contains("FROM tb_material_images");
        assertThat(sql(configuration, "selectMaxSortSeq")).doesNotContain("image_data");
        assertThat(sql(configuration, "selectImageContent")).contains("image_data");
    }

    @Test
    void everyImageQueryIsScopedByTenantAndMaterial() throws Exception {
        Configuration configuration = parseImageMapper();
        for (String id : new String[] {"selectImages", "selectImageContent", "selectMaxSortSeq", "deleteImage"}) {
            assertThat(sql(configuration, id)).contains("tenant_id = ?", "material_id = ?");
        }
        assertThat(sql(configuration, "selectImageContent")).contains("image_id = ?");
        assertThat(sql(configuration, "deleteImage")).contains("image_id = ?");
        assertThat(sql(configuration, "selectImages")).contains("ORDER BY sort_seq, image_id");
    }

    @Test
    void materialLookupHonoursDeletedRowsAndLocksForWrites() throws Exception {
        Configuration configuration = parseImageMapper();
        for (String id : new String[] {"selectMaterialCode", "selectMaterialCodeForUpdate"}) {
            assertThat(sql(configuration, id)).contains("tenant_id = ?", "delete_status = 'N'", "deleted_at IS NULL");
        }
        assertThat(sql(configuration, "selectMaterialCodeForUpdate")).endsWith("FOR UPDATE");
        assertThat(sql(configuration, "selectMaterialCode")).doesNotContain("FOR UPDATE");
    }

    @Test
    void historyUserLookupUsesNumericComparisonWithoutCast() throws Exception {
        String sql = sql(parseImageMapper(), "selectLoginCodeByUserId");
        assertThat(sql).contains("u.user_id = ?").doesNotContainIgnoringCase("cast(").doesNotContain("::");
    }
}
