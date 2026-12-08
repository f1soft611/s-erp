package egovframework.let.co.master.material.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.mapping.BoundSql;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.Test;
import org.springframework.util.StreamUtils;

/** 품목 도움창 쿼리가 이미지 내용·단가 테이블을 읽지 않고, 항상 테넌트·사용 중 품목으로 제한되는지 확인한다. */
class MaterialPickerMapperXmlTest {
    private static final String RESOURCE = "egovframework/mapper/let/co/master/material/MaterialPicker_SQL_postgresql.xml";

    private static String xml() throws Exception {
        try (InputStream stream = MaterialPickerMapperXmlTest.class.getClassLoader().getResourceAsStream(RESOURCE)) {
            assertThat(stream).isNotNull();
            return StreamUtils.copyToString(stream, StandardCharsets.UTF_8);
        }
    }

    private static Configuration parse() throws Exception {
        Configuration configuration = new Configuration();
        try (InputStream stream = MaterialPickerMapperXmlTest.class.getClassLoader().getResourceAsStream(RESOURCE)) {
            new XMLMapperBuilder(stream, configuration, RESOURCE, configuration.getSqlFragments()).parse();
        }
        return configuration;
    }

    private static String sql(Configuration configuration, String id, Map<String, Object> params) {
        BoundSql bound = configuration.getMappedStatement("MaterialPickerDAO." + id).getBoundSql(params);
        return bound.getSql().replaceAll("\\s+", " ").trim();
    }

    @Test
    void neverReadsImageDataOrThePriceTable() throws Exception {
        assertThat(xml()).doesNotContain("image_data").doesNotContain("tb_item_partner_price")
                .contains("COUNT(*) FROM tb_material_images");
    }

    @Test
    void everyQueryIsLimitedToTheTenantAndUsedItems() throws Exception {
        Configuration configuration = parse();
        Map<String, Object> main = new HashMap<String, Object>();
        main.put("tenantId", 1L);
        main.put("mappedOnly", false);
        main.put("limit", 1000);
        Map<String, Object> children = new HashMap<String, Object>();
        children.put("tenantId", 1L);
        children.put("parentIds", Arrays.asList(1L, 2L));
        for (String text : new String[] { sql(configuration, "selectPickerMaterials", main),
                sql(configuration, "selectPickerChildren", children) }) {
            assertThat(text).contains("m.tenant_id = ?").contains("m.delete_status = 'N'")
                    .contains("m.deleted_at IS NULL").contains("m.use_at = 'Y'");
        }
    }

    @Test
    void mappedOnlyAndOrderingUseOneBindValueAndTheTypeFilterIsExact() throws Exception {
        Configuration configuration = parse();
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", 1L);
        params.put("mappedOnly", true);
        params.put("mappedIdCsv", "1,2,3");
        params.put("materialTypeCodes", Arrays.asList("RAW", "SUB"));
        params.put("keyword", "a");
        params.put("limit", 1000);
        String text = sql(configuration, "selectPickerMaterials", params);
        assertThat(text).containsPattern("m\\.material_type_code IN \\(\\s*\\?\\s*,\\s*\\?\\s*\\)")
                .contains("AND m.material_id = ANY (string_to_array(?, ',')::bigint[])")
                .contains("ORDER BY CASE WHEN m.material_id = ANY (string_to_array(?, ',')::bigint[]) THEN 0 ELSE 1 END, m.material_code ASC, m.material_id ASC")
                .endsWith("LIMIT ?");
        assertThat(text).contains("m.material_eng_name ILIKE").contains("m.search_item_name ILIKE");
    }

    @Test
    void hierarchyAndWorkStandardOptionsOnlyApplyWhenRequested() throws Exception {
        Configuration configuration = parse();
        Map<String, Object> plain = new HashMap<String, Object>();
        plain.put("tenantId", 1L);
        plain.put("mappedOnly", false);
        plain.put("limit", 1000);
        String plainSql = sql(configuration, "selectPickerMaterials", plain);
        assertThat(plainSql).doesNotContain("hp.parent_at").doesNotContain("tb_co_work_standard_hd");

        Map<String, Object> tree = new HashMap<String, Object>(plain);
        tree.put("hierarchyOnly", true);
        tree.put("includeWorkStandard", true);
        String treeSql = sql(configuration, "selectPickerMaterials", tree);
        assertThat(treeSql).contains("m.parent_at = 'Y'").contains("hp.parent_at = 'Y'")
                .contains("tb_co_work_standard_hd ws").contains("ws.tenant_id = m.tenant_id")
                .contains("AS work_standard_registered");

        Map<String, Object> byIds = new HashMap<String, Object>();
        byIds.put("tenantId", 1L);
        byIds.put("ids", Arrays.asList(7L));
        assertThat(sql(configuration, "selectPickerByIds", byIds)).contains("m.tenant_id = ?").contains("m.use_at = 'Y'")
                .contains("m.material_id IN");
    }
}
