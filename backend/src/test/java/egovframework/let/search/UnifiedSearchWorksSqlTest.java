package egovframework.let.search;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.io.Resources;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import egovframework.let.search.domain.model.RelatedDocLink;
import egovframework.let.search.domain.model.SearchDocType;

class UnifiedSearchWorksSqlTest {
    private static final String RESOURCE = "egovframework/mapper/let/search/UnifiedSearch_SQL_postgresql.xml";
    private Configuration configuration;

    @BeforeEach
    void load() throws Exception {
        configuration = new Configuration();
        for (String resource : Arrays.asList(RESOURCE,
                "egovframework/mapper/let/groupware/approval/DocumentApproval_SQL_postgresql.xml")) {
            try (InputStream input = Resources.getResourceAsStream(resource)) {
                new XMLMapperBuilder(input, configuration, resource, configuration.getSqlFragments()).parse();
            }
        }
    }

    private String sql(String id, Map<String, Object> params) {
        return configuration.getMappedStatement("UnifiedSearchDAO." + id).getBoundSql(params).getSql()
                .replaceAll("\\s+", " ");
    }

    private Map<String, Object> search(SearchDocType... types) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", 1L);
        params.put("loginCode", "12345");
        params.put("userId", "9");
        params.put("keyword", "x");
        params.put("types", Arrays.asList(types));
        params.put("includeRooms", Arrays.asList(types).contains(SearchDocType.WORKSPACE_POST));
        params.put("firstIndex", 0);
        params.put("recordCountPerPage", 10);
        return params;
    }

    @Test
    void worksPostsOfMyRoomsMatchTitleAndBodyWhoeverWroteThem() {
        String s = sql("selectBusinessDocuments", search(SearchDocType.WORKSPACE_POST));
        String posts = s.split("UNION ALL")[0];
        assertThat(posts).contains("h.title ILIKE").contains("h.contents_html").contains("h.doc_no ILIKE")
                .contains("tb_groupware_workspace_member")
                .doesNotContain("h.writer_id =").doesNotContain("mc.writer_id");
    }

    @Test
    void worksRoomNameIsASeparateResultLimitedToMyRooms() {
        String s = sql("selectBusinessDocuments", search(SearchDocType.WORKSPACE_POST));
        assertThat(s.split("UNION ALL")).hasSize(2);
        assertThat(s.split("UNION ALL")[1]).contains("'WORKSPACE_ROOM'")
                .contains("FROM tb_groupware_workspace_room h").contains("h.tenant_id = ?")
                .contains("h.room_nm ILIKE").contains("tb_groupware_workspace_member");
        assertThat(sql("selectBusinessDocuments", search(SearchDocType.SALES_ORDER)))
                .doesNotContain("WORKSPACE_ROOM");
    }

    @Test
    void archiveMatchesPostTitle() {
        assertThat(sql("selectBusinessDocuments", search(SearchDocType.BOARD_ARCHIVE))).contains("h.title ILIKE");
    }

    @Test
    void outboundAndProductionCarryWhatTheScreenNeedsToOpen() {
        assertThat(sql("selectBusinessDocuments", search(SearchDocType.PURCHASE_OUTBOUND)))
                .contains("rd.purchase_outbound_request_id");
        assertThat(sql("selectBusinessDocuments", search(SearchDocType.PRODUCTION_BATCH)))
                .contains("to_char(h.production_dt, 'YYYY-MM-DD')");
    }

    @Test
    void headerLookupIsTenantScopedActiveOnlyAndNotLimitedToMyDocuments() {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", 1L);
        params.put("type", SearchDocType.SALES_ORDER);
        params.put("ids", "1,2");
        assertThat(sql("selectDocumentHeaders", params)).contains("h.tenant_id = ?").contains("h.use_at = 'Y'")
                .contains("h.sales_order_id = ANY(string_to_array(?, ',')::bigint[])")
                .doesNotContain("h.created_by =");
    }

    @Test
    void everyLinkIsTenantScopedAndFilteredBySide() {
        for (RelatedDocLink link : RelatedDocLink.values()) {
            Map<String, Object> params = new HashMap<>();
            params.put("tenantId", 1L);
            params.put("link", link);
            params.put("ids", "1");
            params.put("downstream", true);
            assertThat(sql("selectRelatedLinks", params)).as(link.name()).contains("x.tenant_id = ?")
                    .contains("x.from_id = ANY");
            params.put("downstream", false);
            assertThat(sql("selectRelatedLinks", params)).as(link.name()).contains("x.to_id = ANY");
        }
        assertThat(RelatedDocLink.QUOTATION_ORDER.getSql()).contains("o.quot_no = q.quotation_no");
        List<SearchDocType> types = SearchDocType.businessTypes();
        for (RelatedDocLink link : RelatedDocLink.values()) {
            assertThat(types).contains(link.getFrom(), link.getTo());
        }
    }
}
