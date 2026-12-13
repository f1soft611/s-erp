package egovframework.let.system.history.change.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.TransactionStatus;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import egovframework.let.system.history.change.domain.model.SystemChangeHistoryVO;
import egovframework.let.system.history.change.domain.repository.SystemChangeHistoryDAO;
import egovframework.let.system.history.change.service.impl.SystemChangeHistoryServiceImpl;
import egovframework.let.stock.opening.domain.model.StockOpeningVO;

class SystemChangeHistoryServiceImplTest {

    private final SystemChangeHistoryDAO dao = mock(SystemChangeHistoryDAO.class);
    private final PlatformTransactionManager txManager = mock(PlatformTransactionManager.class);
    private final ObjectMapper json = new ObjectMapper();
    private SystemChangeHistoryServiceImpl service;

    @BeforeEach
    void setUp() {
        service = new SystemChangeHistoryServiceImpl(dao, txManager);
    }

    private SampleDoc sample(String remark) {
        SampleDoc doc = new SampleDoc();
        doc.setId(10L);
        doc.setRemark(remark);
        doc.setAmount(new BigDecimal("200.00"));
        doc.setOrderDt(LocalDate.of(2026, 12, 1));
        doc.setPassword("pw-hash");
        doc.setImage("data:image/png;base64,AAAA");
        doc.setUpdatedAt("2026-12-01 10:00");
        SampleDetail detail = new SampleDetail();
        detail.setLineNo(1);
        detail.setApiToken("tok-123");
        detail.setQty(new BigDecimal("2.50"));
        doc.getDetails().add(detail);
        return doc;
    }

    private SystemChangeHistoryVO inserted() throws Exception {
        ArgumentCaptor<SystemChangeHistoryVO> captor = ArgumentCaptor.forClass(SystemChangeHistoryVO.class);
        verify(dao).insert(captor.capture());
        return captor.getValue();
    }

    @Test
    void recordCreateStoresAfterOnlyWithDocumentIdentity() throws Exception {
        service.recordCreate(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", sample("first"));

        SystemChangeHistoryVO vo = inserted();
        assertThat(vo.getTenantId()).isEqualTo(71L);
        assertThat(vo.getModuleCd()).isEqualTo("SALES");
        assertThat(vo.getDocType()).isEqualTo("SALES_ORDER");
        assertThat(vo.getDocId()).isEqualTo(10L);
        assertThat(vo.getDocNo()).isEqualTo("SO-1");
        assertThat(vo.getActionCd()).isEqualTo("CREATE");
        assertThat(vo.getChangedBy()).isEqualTo("hong");
        assertThat(vo.getBeforeSnapshot()).isNull();
        assertThat(json.readTree(vo.getAfterSnapshot()).get("remark").asText()).isEqualTo("first");
    }

    @Test
    void snapshotFailureRollsBackItsSavepointAndDoesNotEscape() throws Exception {
        TransactionStatus status = mock(TransactionStatus.class);
        when(txManager.getTransaction(any(TransactionDefinition.class))).thenReturn(status);

        assertThatCode(() -> service.recordCreateWithSnapshot(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1",
                () -> { throw new Exception("query failed"); })).doesNotThrowAnyException();

        verify(txManager).rollback(status);
        verify(dao, never()).insert(any(SystemChangeHistoryVO.class));
    }

    @Test
    void snapshotInsertFailureDoesNotEscape() throws Exception {
        doThrow(new IllegalStateException("db down")).when(dao).insert(any(SystemChangeHistoryVO.class));

        assertThatCode(() -> service.recordCreateWithSnapshot(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1",
                () -> sample("saved"))).doesNotThrowAnyException();
    }

    @Test
    void snapshotDropsSensitiveAndIgnoredFieldsAtEveryDepth() throws Exception {
        service.recordCreate(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", sample("first"));

        String after = inserted().getAfterSnapshot();
        assertThat(after).doesNotContain("pw-hash").doesNotContain("tok-123").doesNotContain("base64");
        JsonNode tree = json.readTree(after);
        assertThat(tree.has("password")).isFalse();
        assertThat(tree.has("image")).isFalse();
        assertThat(tree.get("details").get(0).has("apiToken")).isFalse();
    }

    @Test
    void stockOpeningDisplayFieldsAreExcludedFromHistorySnapshots() throws Exception {
        StockOpeningVO opening = new StockOpeningVO();
        opening.setCreatedByName("홍길동");
        opening.setCreatedByProfileImage("data:image/png;base64,profile-data");
        opening.setUpdatedByName("수정자");

        service.recordCreate(ChangeDoc.STOCK_OPENING, 71L, "hong", 10L, "SB-1", opening);

        String after = inserted().getAfterSnapshot();
        JsonNode tree = json.readTree(after);
        assertThat(after).doesNotContain("profile-data");
        assertThat(tree.has("createdByName")).isFalse();
        assertThat(tree.has("createdByProfileImage")).isFalse();
        assertThat(tree.has("updatedByName")).isFalse();

        JsonNode response = json.valueToTree(opening);
        assertThat(response.has("createdByName")).isTrue();
        assertThat(response.has("createdByProfileImage")).isTrue();
        assertThat(response.has("updatedByName")).isTrue();
    }

    @Test
    void snapshotKeepsDecimalScaleAndIsoDates() throws Exception {
        service.recordCreate(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", sample("first"));

        String after = inserted().getAfterSnapshot();
        assertThat(after).contains("\"amount\":200.00");
        assertThat(after).contains("\"qty\":2.50");
        assertThat(json.readTree(after).get("orderDt").asText()).isEqualTo("2026-12-01");
    }

    @Test
    void recordUpdateStoresBeforeAndAfter() throws Exception {
        service.recordUpdate(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", sample("old"), sample("new"));

        SystemChangeHistoryVO vo = inserted();
        assertThat(vo.getActionCd()).isEqualTo("UPDATE");
        assertThat(json.readTree(vo.getBeforeSnapshot()).get("remark").asText()).isEqualTo("old");
        assertThat(json.readTree(vo.getAfterSnapshot()).get("remark").asText()).isEqualTo("new");
    }

    @Test
    void recordUpdateSkipsWhenNothingChanged() throws Exception {
        service.recordUpdate(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", sample("same"), sample("same"));

        verify(dao, never()).insert(any(SystemChangeHistoryVO.class));
    }

    @Test
    void recordUpdateSkipsWhenOnlyAuditFieldsDiffer() throws Exception {
        SampleDoc before = sample("same");
        SampleDoc after = sample("same");
        after.setUpdatedAt("2026-12-01 11:30");
        after.setUpdatedBy("kim");

        service.recordUpdate(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", before, after);

        verify(dao, never()).insert(any(SystemChangeHistoryVO.class));
    }

    @Test
    void recordUpdateStoresWhenDetailChanged() throws Exception {
        SampleDoc after = sample("same");
        after.getDetails().get(0).setQty(new BigDecimal("3.00"));

        service.recordUpdate(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", sample("same"), after);

        assertThat(inserted().getActionCd()).isEqualTo("UPDATE");
    }

    @Test
    void recordDeleteStoresBeforeOnly() throws Exception {
        service.recordDelete(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", sample("gone"));

        SystemChangeHistoryVO vo = inserted();
        assertThat(vo.getActionCd()).isEqualTo("DELETE");
        assertThat(vo.getAfterSnapshot()).isNull();
        assertThat(json.readTree(vo.getBeforeSnapshot()).get("remark").asText()).isEqualTo("gone");
    }

    @Test
    void neverThrowsWhenInsertFails() throws Exception {
        doThrow(new IllegalStateException("db down")).when(dao).insert(any(SystemChangeHistoryVO.class));

        assertThatCode(() -> service.recordCreate(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", sample("x")))
                .doesNotThrowAnyException();
        assertThatCode(() -> service.recordUpdate(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", sample("a"), sample("b")))
                .doesNotThrowAnyException();
        assertThatCode(() -> service.recordDelete(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", sample("x")))
                .doesNotThrowAnyException();
    }

    @Test
    void neverThrowsWhenCheckedExceptionIsRaisedByDao() throws Exception {
        doThrow(new Exception("checked")).when(dao).insert(any(SystemChangeHistoryVO.class));

        assertThatCode(() -> service.recordCreate(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", sample("x")))
                .doesNotThrowAnyException();
    }

    @Test
    void neverThrowsWhenSerializationFails() throws Exception {
        Object selfReferencing = new Object() {
            @SuppressWarnings("unused")
            public Object getSelf() {
                return this;
            }
        };

        assertThatCode(() -> service.recordCreate(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", selfReferencing))
                .doesNotThrowAnyException();
        verify(dao, never()).insert(any(SystemChangeHistoryVO.class));
    }

    @Test
    void skipsWhenRequiredValuesAreMissing() throws Exception {
        service.recordCreate(null, 71L, "hong", 10L, "SO-1", sample("x"));
        service.recordCreate(ChangeDoc.SALES_ORDER, null, "hong", 10L, "SO-1", sample("x"));
        service.recordCreate(ChangeDoc.SALES_ORDER, 71L, "hong", null, "SO-1", sample("x"));
        service.recordCreate(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", null);
        service.recordUpdate(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", null, sample("x"));
        service.recordUpdate(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", sample("x"), null);
        service.recordDelete(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", null);

        verify(dao, never()).insert(any(SystemChangeHistoryVO.class));
    }

    @Test
    void skipsSnapshotsLargerThanLimit() throws Exception {
        char[] big = new char[600 * 1024];
        java.util.Arrays.fill(big, 'a');

        service.recordCreate(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", sample(new String(big)));

        verify(dao, never()).insert(any(SystemChangeHistoryVO.class));
    }

    @Test
    void truncatesLongDocNoAndChangedBy() throws Exception {
        StringBuilder longText = new StringBuilder();
        for (int i = 0; i < 200; i++) {
            longText.append('x');
        }

        service.recordCreate(ChangeDoc.SALES_ORDER, 71L, longText.toString(), 10L, longText.toString(), sample("x"));

        SystemChangeHistoryVO vo = inserted();
        assertThat(vo.getDocNo()).hasSize(50);
        assertThat(vo.getChangedBy()).hasSize(100);
    }

    @Test
    void writesInsideNestedTransactionSoFailureDoesNotPoisonBusinessTransaction() throws Exception {
        service.recordCreate(ChangeDoc.SALES_ORDER, 71L, "hong", 10L, "SO-1", sample("x"));

        ArgumentCaptor<TransactionDefinition> captor = ArgumentCaptor.forClass(TransactionDefinition.class);
        verify(txManager).getTransaction(captor.capture());
        assertThat(captor.getValue().getPropagationBehavior()).isEqualTo(TransactionDefinition.PROPAGATION_NESTED);
    }

    @Test
    void changeDocRegistersSalesOrder() {
        assertThat(ChangeDoc.SALES_ORDER.getModuleCd()).isEqualTo("SALES");
        assertThat(ChangeDoc.SALES_ORDER.getLabel()).isEqualTo("수주");
        assertThat(ChangeDoc.SALES_ORDER.getReadMenuPath()).isEqualTo("/sales/order/status");
        assertThat(ChangeDoc.fromName("SALES_ORDER")).isSameAs(ChangeDoc.SALES_ORDER);
        assertThat(ChangeDoc.fromName("NOPE")).isNull();
        assertThat(ChangeDoc.fromName(null)).isNull();
    }

    public static class SampleDoc implements Serializable {
        private static final long serialVersionUID = 1L;
        private Long id;
        private String remark;
        private BigDecimal amount;
        private LocalDate orderDt;
        private String password;
        @HistoryIgnore
        private String image;
        private String updatedAt;
        private String updatedBy;
        private List<SampleDetail> details = new ArrayList<SampleDetail>();

        public Long getId() { return id; }
        public void setId(Long id) { this.id = id; }
        public String getRemark() { return remark; }
        public void setRemark(String remark) { this.remark = remark; }
        public BigDecimal getAmount() { return amount; }
        public void setAmount(BigDecimal amount) { this.amount = amount; }
        public LocalDate getOrderDt() { return orderDt; }
        public void setOrderDt(LocalDate orderDt) { this.orderDt = orderDt; }
        public String getPassword() { return password; }
        public void setPassword(String password) { this.password = password; }
        public String getImage() { return image; }
        public void setImage(String image) { this.image = image; }
        public String getUpdatedAt() { return updatedAt; }
        public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }
        public String getUpdatedBy() { return updatedBy; }
        public void setUpdatedBy(String updatedBy) { this.updatedBy = updatedBy; }
        public List<SampleDetail> getDetails() { return details; }
        public void setDetails(List<SampleDetail> details) { this.details = details; }
    }

    public static class SampleDetail implements Serializable {
        private static final long serialVersionUID = 1L;
        private Integer lineNo;
        private String apiToken;
        private BigDecimal qty;

        public Integer getLineNo() { return lineNo; }
        public void setLineNo(Integer lineNo) { this.lineNo = lineNo; }
        public String getApiToken() { return apiToken; }
        public void setApiToken(String apiToken) { this.apiToken = apiToken; }
        public BigDecimal getQty() { return qty; }
        public void setQty(BigDecimal qty) { this.qty = qty; }
    }
}
