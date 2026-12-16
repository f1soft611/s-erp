package egovframework.let.search;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.apache.ibatis.builder.xml.XMLMapperBuilder;
import org.apache.ibatis.io.Resources;
import org.apache.ibatis.session.Configuration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import egovframework.let.search.domain.model.BusinessDocumentRowVO;
import egovframework.let.search.domain.model.FileRowVO;
import egovframework.let.search.domain.model.SearchDocType;
import egovframework.let.search.domain.model.SearchFileParent;
import egovframework.let.search.domain.repository.UnifiedSearchDAO;

class UnifiedSearchDAOTest {
    private static final String RESOURCE = "egovframework/mapper/let/search/UnifiedSearch_SQL_postgresql.xml";
    private static final String APPROVAL_RESOURCE =
            "egovframework/mapper/let/groupware/approval/DocumentApproval_SQL_postgresql.xml";
    private Configuration configuration;

    @BeforeEach
    void load() throws Exception {
        configuration = new Configuration();
        // 통합검색 Mapper 를 먼저 읽어도 결재 Mapper 의 공유 조각 참조가 나중에 해석되는지 함께 확인한다.
        parse(RESOURCE);
        parse(APPROVAL_RESOURCE);
    }

    private void parse(String resource) throws Exception {
        try (InputStream input = Resources.getResourceAsStream(resource)) {
            new XMLMapperBuilder(input, configuration, resource, configuration.getSqlFragments()).parse();
        }
    }

    private String fileSql(String id, List<SearchFileParent> rules, String keyword) {
        Map<String, Object> p = new HashMap<String, Object>();
        p.put("tenantId", 1L);
        p.put("loginCode", "12345");
        p.put("drafterId", "12345");
        p.put("participantUserId", "9");
        p.put("keyword", keyword);
        p.put("ownerRules", rules);
        p.put("firstIndex", 0);
        p.put("recordCountPerPage", 10);
        return configuration.getMappedStatement(id).getBoundSql(p).getSql().replaceAll("\\s+", " ");
    }

    @Test
    void fileSqlFiltersTenantDeletedOwnUploadAndEscapedFileName() {
        String s = fileSql("UnifiedSearchDAO.selectFiles", Collections.<SearchFileParent>emptyList(), "x");
        assertThat(s).contains("FROM tb_common_file f")
                .contains("f.tenant_id = ?")
                .contains("f.deleted_yn = 'N'")
                .contains("f.file_usage_type = 'ATTACHMENT'")
                .contains("f.file_name ILIKE ('%' || ? || '%') ESCAPE '\\'")
                .contains("v.uploaded_by = ? OR v.parent_visible")
                .contains("ORDER BY v.created_at DESC, v.file_id DESC")
                .contains("LIMIT ? OFFSET ?")
                .doesNotContain("object_key").doesNotContain("bucket_name").doesNotContain("file_path");
        assertThat(fileSql("UnifiedSearchDAO.selectFiles", Collections.<SearchFileParent>emptyList(), ""))
                .doesNotContain("ILIKE");
    }

    @Test
    void fileSqlResolvesCommentAttachmentThroughCommonComment() {
        String s = fileSql("UnifiedSearchDAO.selectFiles", SearchFileParent.all(), "x");
        assertThat(s).contains("LEFT JOIN tb_common_comment c")
                .contains("c.comment_id = f.owner_id")
                .contains("c.tenant_id = f.tenant_id")
                .contains("c.owner_type || '_COMMENT' = f.owner_type")
                .contains("c.deleted_yn = 'N'");
    }

    @Test
    void fileSqlChecksEveryParentRuleWithinTenant() {
        String s = fileSql("UnifiedSearchDAO.selectFiles", SearchFileParent.all(), "x");
        for (SearchFileParent rule : SearchFileParent.all()) {
            assertThat(s).as(rule.getOwnerType()).contains("b.parent_type = '" + rule.getOwnerType() + "'");
            SearchDocType type = rule.getDocType();
            if (type != null) {
                assertThat(s).as(rule.getOwnerType()).contains("FROM " + type.getTable()
                        + " h WHERE h.tenant_id = b.tenant_id AND h." + type.getIdColumn() + " = b.parent_id AND h."
                        + type.getAuthorColumn() + (type.isAuthorUserId() ? " = CAST(? AS bigint)" : " = ?"));
                if (type.getActiveCondition() != null) {
                    assertThat(s).as(rule.getOwnerType()).contains(type.getActiveCondition());
                }
            }
        }
        assertThat(s).contains("FROM tb_board_post h WHERE h.tenant_id = b.tenant_id AND h.post_id = b.parent_id"
                + " AND h.board_type_code = 'NOTICE' AND h.is_deleted = 'N'");
        assertThat(s).contains("FROM public.tb_electronic_approval_main m WHERE m.tenant_id = b.tenant_id"
                + " AND m.electronic_approval_id = b.parent_id AND m.deleted_yn = 'N'");
        String count = fileSql("UnifiedSearchDAO.selectFileCount", SearchFileParent.all(), "x");
        assertThat(count).contains("COUNT(*)").contains("f.tenant_id = ?")
                .contains("f.file_usage_type = 'ATTACHMENT'")
                .contains("v.uploaded_by = ? OR v.parent_visible");
    }

    @Test
    void fileApprovalRuleIsTheSameAsApprovalDocumentSearchRule() {
        String approvalSql = configuration.getMappedStatement("DocumentApprovalDAO.selectRelatedDocumentPage")
                .getBoundSql(approvalParams()).getSql().replaceAll("\\s+", " ");
        String access = configuration.getSqlFragments().get("DocumentApprovalDAO.documentReadAccess")
                .getStringBody().replaceAll("#\\{[^}]+\\}", "?").replaceAll("\\s+", " ").trim();
        assertThat(access).contains("m.drafter_id = ?").contains("m.document_status != 'DRAFT'")
                .contains("l.participant_user_id = ?");
        assertThat(approvalSql).contains("m.tenant_id = ? AND m.deleted_yn = 'N' " + access);
        String fileSqlText = fileSql("UnifiedSearchDAO.selectFiles",
                Collections.singletonList(SearchFileParent.fromOwnerType("APPROVAL")), "x");
        assertThat(fileSqlText).contains("m.deleted_yn = 'N' " + access);
    }

    private Map<String, Object> approvalParams() {
        Map<String, Object> p = new HashMap<String, Object>();
        p.put("tenantId", 1L);
        p.put("drafterId", "12345");
        p.put("participantUserId", "9");
        p.put("scope", "ALL");
        p.put("sortField", "updatedAt");
        p.put("sortDirection", "DESC");
        return p;
    }

    @Test
    void workStandardAuthorIsComparedAsUserIdBigintInDocumentAndFileSql() {
        // tb_co_work_standard_hd.created_by 는 bigint(tb_user.user_id = LoginVO.uniqId)다. 로그인 코드와 비교하면 타입 오류.
        assertThat(SearchDocType.WORK_STANDARD.isAuthorUserId()).isTrue();
        for (SearchDocType type : SearchDocType.values()) {
            if (type != SearchDocType.WORK_STANDARD) {
                assertThat(type.isAuthorUserId()).as(type.name()).isFalse();
            }
        }
        Map<String, Object> p = new HashMap<String, Object>();
        p.put("tenantId", 1L);
        p.put("loginCode", "12345");
        p.put("userId", "9");
        p.put("keyword", "x");
        p.put("types", Arrays.asList(SearchDocType.WORK_STANDARD));
        p.put("firstIndex", 0);
        p.put("recordCountPerPage", 10);
        org.apache.ibatis.mapping.BoundSql doc = configuration
                .getMappedStatement("UnifiedSearchDAO.selectBusinessDocuments").getBoundSql(p);
        assertThat(doc.getSql().replaceAll("\\s+", " ")).contains("h.created_by = CAST(? AS bigint)")
                .doesNotContain("h.created_by = ?");
        assertThat(doc.getParameterMappings()).extracting("property").contains("userId").doesNotContain("loginCode");

        p.put("drafterId", "12345");
        p.put("participantUserId", "9");
        p.put("ownerRules", Collections.singletonList(SearchFileParent.fromOwnerType("WORK_STANDARD")));
        String file = configuration.getMappedStatement("UnifiedSearchDAO.selectFiles").getBoundSql(p).getSql()
                .replaceAll("\\s+", " ");
        assertThat(file).contains("h.work_standard_id = b.parent_id AND h.created_by = CAST(? AS bigint)");
    }

    @Test
    void fileRowVoHoldsFields() {
        FileRowVO vo = new FileRowVO();
        vo.setFileId(1L);
        vo.setFileName("a.pdf");
        vo.setOwnerType("SALES_ORDER_COMMENT");
        vo.setOwnerId(2L);
        vo.setUploadedBy("12345");
        vo.setParentType("SALES_ORDER");
        vo.setParentId(3L);
        vo.setParentVisible(true);
        vo.setParentNo("SO-3");
        assertThat(vo.getFileName()).isEqualTo("a.pdf");
        assertThat(vo.getOwnerId()).isEqualTo(2L);
        assertThat(vo.getUploadedBy()).isEqualTo("12345");
        assertThat(vo.isParentVisible()).isTrue();
        assertThat(vo.getParentNo()).isEqualTo("SO-3");
    }

    @Test
    void ownerTypeMappingFoldsCanonicalNames() {
        assertThat(SearchFileParent.fromOwnerType("ARCHIVE").getDocType()).isEqualTo(SearchDocType.BOARD_ARCHIVE);
        assertThat(SearchFileParent.fromOwnerType("WORKSPACE").getDocType()).isEqualTo(SearchDocType.WORKSPACE_POST);
        assertThat(SearchFileParent.fromOwnerType("SALES_ORDER").getDocType()).isEqualTo(SearchDocType.SALES_ORDER);
        assertThat(SearchFileParent.fromOwnerType("WORK_STANDARD").getDocType()).isEqualTo(SearchDocType.WORK_STANDARD);
        assertThat(SearchFileParent.fromOwnerType("APPROVAL").getLabel()).isEqualTo("전자결재 문서");
        assertThat(SearchFileParent.fromOwnerType("NOTICE").getLabel()).isEqualTo("공지사항");
        assertThat(SearchFileParent.fromOwnerType("DRAFTING_WORK_TEMPLATE")).isNull();
        assertThat(SearchFileParent.fromOwnerType("BOARD_ARCHIVE")).isNull();
        assertThat(SearchFileParent.fromOwnerType("SALES_ORDER_COMMENT")).isNull();
        assertThat(SearchFileParent.fromOwnerType(null)).isNull();
    }

    private String sql(String id, List<SearchDocType> types, String keyword) {
        Map<String, Object> p = new HashMap<String, Object>();
        p.put("tenantId", 1L);
        p.put("loginCode", "12345");
        p.put("keyword", keyword);
        p.put("types", types);
        p.put("firstIndex", 0);
        p.put("recordCountPerPage", 10);
        return configuration.getMappedStatement(id).getBoundSql(p).getSql().replaceAll("\\s+", " ");
    }

    @Test
    void escapeLikeEscapesWildcardsAndBackslash() {
        assertThat(UnifiedSearchDAO.escapeLike("a%b_c\\")).isEqualTo("a\\%b\\_c\\\\");
        assertThat(UnifiedSearchDAO.escapeLike(null)).isEqualTo("");
    }

    @Test
    void emptyTypesYieldEmptyResultWithoutQuery() throws Exception {
        UnifiedSearchDAO dao = new UnifiedSearchDAO();
        Map<String, Object> p = new HashMap<String, Object>();
        p.put("types", Collections.<SearchDocType>emptyList());
        assertThat(dao.selectBusinessDocuments(p)).isEmpty();
        assertThat(dao.selectBusinessDocumentCount(p)).isEqualTo(0L);
    }

    @Test
    void everyTypeFiltersTenantAuthorAndActiveCondition() {
        for (SearchDocType type : SearchDocType.values()) {
            String s = sql("UnifiedSearchDAO.selectBusinessDocuments", Arrays.asList(type), "x");
            assertThat(s).as(type.name()).contains("h.tenant_id = ?");
            assertThat(s).as(type.name()).contains("h." + type.getAuthorColumn()
                    + (type.isAuthorUserId() ? " = CAST(? AS bigint)" : " = ?"));
            assertThat(s).as(type.name()).contains("FROM " + type.getTable() + " h");
            if (type.getActiveCondition() != null) {
                assertThat(s).as(type.name()).contains(type.getActiveCondition());
            }
        }
    }

    @Test
    void tenantPresentInEveryUnionBranchAndOrderingIsFixed() {
        List<SearchDocType> all = new ArrayList<SearchDocType>(SearchDocType.businessTypes());
        String s = sql("UnifiedSearchDAO.selectBusinessDocuments", all, "x");
        assertThat(s.split("UNION ALL")).hasSize(all.size());
        for (String branch : s.split("UNION ALL")) {
            assertThat(branch).contains("h.tenant_id = ?");
        }
        assertThat(s).contains("GREATEST(h.created_at, h.updated_at)")
                .contains("ORDER BY sort_at DESC, type_order ASC, doc_id DESC")
                .contains("LIMIT ? OFFSET ?");
    }

    @Test
    void keywordUsesEscapedIlikeAcrossNumberRemarkAndPartner() {
        String withPartner = sql("UnifiedSearchDAO.selectBusinessDocuments",
                Arrays.asList(SearchDocType.SALES_ORDER), "x");
        assertThat(withPartner).contains("h.order_no ILIKE").contains("h.remark ILIKE")
                .contains("c.customer_name FROM tb_customer_info").contains("ESCAPE '\\'");
        String noPartnerNoRemark = sql("UnifiedSearchDAO.selectBusinessDocuments",
                Arrays.asList(SearchDocType.WORK_STANDARD), "x");
        assertThat(noPartnerNoRemark).contains("h.work_standard_no ILIKE").doesNotContain("h.remark");
        String noKeyword = sql("UnifiedSearchDAO.selectBusinessDocuments",
                Arrays.asList(SearchDocType.SALES_ORDER), "");
        assertThat(noKeyword).doesNotContain("ILIKE");
    }

    @Test
    void countStatementUsesSameFilters() {
        String s = sql("UnifiedSearchDAO.selectBusinessDocumentCount", Arrays.asList(SearchDocType.SALES_ORDER), "x");
        assertThat(s).contains("COUNT(*)").contains("h.tenant_id = ?").contains("h.use_at = 'Y'");
    }

    @Test
    void rowVoHoldsFields() {
        BusinessDocumentRowVO vo = new BusinessDocumentRowVO();
        vo.setDocType("SALES_ORDER");
        vo.setDocId(3L);
        assertThat(vo.getDocType()).isEqualTo("SALES_ORDER");
        assertThat(vo.getDocId()).isEqualTo(3L);
    }
}
