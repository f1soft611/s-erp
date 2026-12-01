package egovframework.let.materials.outbound.status.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.materials.outbound.status.domain.model.PurchaseOutboundStatusSearchVO;
import egovframework.let.materials.outbound.status.domain.repository.PurchaseOutboundStatusDAO;

class PurchaseOutboundStatusServiceImplTest {

    private static final Long TENANT = 1L;

    @Mock
    private PurchaseOutboundStatusDAO dao;

    private PurchaseOutboundStatusServiceImpl service;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        service = new PurchaseOutboundStatusServiceImpl(dao);
    }

    private PurchaseOutboundStatusSearchVO search() {
        PurchaseOutboundStatusSearchVO search = new PurchaseOutboundStatusSearchVO();
        search.setRequestDtFrom("2026-11-01");
        search.setRequestDtTo("2026-11-30");
        return search;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> captureParams() throws Exception {
        ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
        verify(dao).selectOutboundStatusList(captor.capture());
        return captor.getValue();
    }

    @Test
    void requiresTheRequestDateRange() throws Exception {
        PurchaseOutboundStatusSearchVO missing = new PurchaseOutboundStatusSearchVO();
        assertThatThrownBy(() -> service.selectOutboundStatusList(TENANT, missing))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
        PurchaseOutboundStatusSearchVO onlyFrom = new PurchaseOutboundStatusSearchVO();
        onlyFrom.setRequestDtFrom("2026-11-01");
        assertThatThrownBy(() -> service.selectOutboundStatusList(TENANT, onlyFrom))
                .isInstanceOf(ResponseStatusException.class);
        verify(dao, never()).selectOutboundStatusList(anyMap());
    }

    @Test
    void rejectsAReversedOrMalformedRange() {
        PurchaseOutboundStatusSearchVO reversed = search();
        reversed.setRequestDtFrom("2026-12-01");
        assertThatThrownBy(() -> service.selectOutboundStatusList(TENANT, reversed))
                .hasMessageContaining("시작일이 종료일보다 늦습니다");
        PurchaseOutboundStatusSearchVO malformed = search();
        malformed.setRequestDtTo("2026/11/30");
        assertThatThrownBy(() -> service.selectOutboundStatusList(TENANT, malformed))
                .hasMessageContaining("날짜 형식");
    }

    @Test
    void defaultsToActiveStatusAndAllProgress() throws Exception {
        service.selectOutboundStatusList(TENANT, search());
        Map<String, Object> params = captureParams();
        assertThat(params.get("status")).isEqualTo("ACTIVE");
        assertThat(params.get("progress")).isNull();
        assertThat(params.get("tenantId")).isEqualTo(TENANT);
        assertThat(params.get("requestDtFrom")).isEqualTo("2026-11-01");
    }

    @Test
    void passesStatusAndProgressFiltersAndTrimsText() throws Exception {
        PurchaseOutboundStatusSearchVO search = search();
        search.setStatus("ALL");
        search.setProgress("PARTIAL");
        search.setKeyword("  MQ-2026 ");
        search.setRequesterKeyword("   ");
        service.selectOutboundStatusList(TENANT, search);
        Map<String, Object> params = captureParams();
        assertThat(params.get("status")).isEqualTo("ALL");
        assertThat(params.get("progress")).isEqualTo("PARTIAL");
        assertThat(params.get("keyword")).isEqualTo("MQ-2026");
        assertThat(params.get("requesterKeyword")).isNull();
    }

    @Test
    @SuppressWarnings("unchecked")
    void historyRequiresARequestAndScopesToTheTenant() throws Exception {
        assertThatThrownBy(() -> service.selectOutboundHistory(TENANT, null))
                .isInstanceOf(ResponseStatusException.class);
        service.selectOutboundHistory(TENANT, 7L);
        ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
        verify(dao).selectOutboundHistory(captor.capture());
        assertThat(captor.getValue().get("tenantId")).isEqualTo(TENANT);
        assertThat(captor.getValue().get("purchaseOutboundRequestId")).isEqualTo(7L);
    }

    @Test
    void rejectsUnknownStatusOrProgress() {
        PurchaseOutboundStatusSearchVO badStatus = search();
        badStatus.setStatus("DELETED");
        assertThatThrownBy(() -> service.selectOutboundStatusList(TENANT, badStatus))
                .isInstanceOf(ResponseStatusException.class);
        PurchaseOutboundStatusSearchVO badProgress = search();
        badProgress.setProgress("HALF");
        assertThatThrownBy(() -> service.selectOutboundStatusList(TENANT, badProgress))
                .isInstanceOf(ResponseStatusException.class);
    }
}
