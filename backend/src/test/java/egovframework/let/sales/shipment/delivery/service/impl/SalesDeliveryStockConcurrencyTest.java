package egovframework.let.sales.shipment.delivery.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicLong;
import javax.sql.DataSource;

import org.apache.ibatis.session.SqlSessionFactory;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.mockito.ArgumentCaptor;
import org.mybatis.spring.SqlSessionFactoryBean;
import org.springframework.aop.framework.ProxyFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.transaction.annotation.AnnotationTransactionAttributeSource;
import org.springframework.transaction.interceptor.TransactionInterceptor;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.DecimalColumnContract;
import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.sales.order.status.service.SalesLineStatusService;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailRequestVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryLotRequestVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryRequestVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryVO;
import egovframework.let.sales.shipment.delivery.domain.repository.SalesDeliveryDAO;
import egovframework.let.sales.shipment.delivery.service.SalesDeliveryService;
import egovframework.let.sales.shipment.deliveryplan.service.SalesDeliveryPlanService;
import egovframework.let.sales.shipment.statement.service.impl.SalesStatementServiceImpl;
import egovframework.let.stock.ledger.domain.model.StockPostRequestVO;
import egovframework.let.stock.ledger.domain.repository.StockLedgerDAO;
import egovframework.let.stock.ledger.service.impl.StockLedgerServiceImpl;
import egovframework.let.stock.lot.domain.model.StockLotVO;
import egovframework.let.stock.lot.domain.repository.StockLotDAO;
import egovframework.let.stock.lot.service.StockLotService;
import egovframework.let.stock.lot.service.impl.StockLotServiceImpl;
import egovframework.let.stock.status.domain.model.StockStatusResultVO;
import egovframework.let.stock.status.domain.model.StockStatusRowVO;
import egovframework.let.stock.status.domain.model.StockStatusSearchVO;
import egovframework.let.stock.status.domain.repository.StockStatusDAO;
import egovframework.let.stock.status.service.impl.StockStatusServiceImpl;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.policies.service.SystemPolicyService;

/**
 * 납품 재고 연계의 동시성·잠금 테스트 (구매출고 동시성 테스트와 같은 필수 시나리오, 사양서 20261207_007 5절).
 * <ul>
 * <li>외부 클래스: DB 없이 증명할 수 있는 부분. 잠금 키 정렬(문서 간 반대 입력 순서)·잠금 후 차감 순서·409 전파.</li>
 * <li>{@link PostgresIntegration}: 격리 DB 전용 실제 동시성. SALES_FLOW_TEST_URL(127.0.0.1의 s_erp_mcp_test),
 * SALES_FLOW_TEST_USER(postgres 불가), SALES_FLOW_TEST_PASSWORD 가 모두 있어야 실행되고, 없으면 건너뛴다.
 * 중앙 업무 DB에는 절대 연결하지 않는다.</li>
 * </ul>
 */
class SalesDeliveryStockConcurrencyTest {

    private static final long TENANT = 7200L;
    private static final String USER = "stock-user";
    private static final long WAREHOUSE = 7200030L;
    private static final long CUSTOMER = 7200001L;
    private static final long MATERIAL_A = 7200020L;
    private static final long MATERIAL_B = 7200021L;
    private static final LocalDate DAY = LocalDate.of(2026, 12, 5);

    // ---------------------------------------------------------------- DB 없이 증명하는 부분

    private StockLedgerDAO ledgerDao;
    private StockLotService lotService;
    private SalesDeliveryDAO dao;
    private SalesDeliveryServiceImpl service;

    @BeforeEach
    void setUpMocks() throws Exception {
        ledgerDao = mock(StockLedgerDAO.class);
        lotService = mock(StockLotService.class);
        dao = mock(SalesDeliveryDAO.class);
        when(ledgerDao.selectClosedUntil(anyLong())).thenReturn(null);
        when(ledgerDao.selectOnhandKeysBySource(anyMap())).thenReturn(new ArrayList<egovframework.let.stock.ledger.domain.model.StockUnitKeyVO>());
        when(ledgerDao.subtractOnhand(anyMap())).thenReturn(1);
        final AtomicLong ledgerIds = new AtomicLong(9000L);
        when(ledgerDao.insertLedger(any())).thenAnswer(invocation -> Long.valueOf(ledgerIds.incrementAndGet()));
        when(lotService.listStockLots(anyLong(), anyLong(), anyLong(), any(), any(), any()))
                .thenReturn(Arrays.asList(stockLot(900L), stockLot(901L), stockLot(950L)));
        stubDeliveryDao(dao);
        SystemPolicyService policy = mock(SystemPolicyService.class);
        Map<String, Object> rule = new HashMap<String, Object>();
        rule.put("places", 3);
        rule.put("rounding", "DOWN");
        when(policy.getGridDecimals(TENANT)).thenReturn(Collections.singletonMap("SALES", rule));
        when(policy.getStatementIssueMode(TENANT)).thenReturn("MANUAL");
        IdSequenceService sequences = mock(IdSequenceService.class);
        when(sequences.nextValue(anyString(), anyString(), anyString())).thenReturn(1L);
        SalesDeliveryStockRecorder recorder =
                new SalesDeliveryStockRecorder(new StockLedgerServiceImpl(ledgerDao), lotService);
        service = new SalesDeliveryServiceImpl(dao, sequences, mock(SalesDeliveryPlanService.class), policy,
                mock(SalesStatementServiceImpl.class), mock(SystemChangeHistoryService.class),
                mock(SalesLineStatusService.class), new SalesDeliveryStockCoordinator(dao, recorder));
    }

    @Test
    void lockKeys_areSortedAndIdenticalForTwoDocumentsTouchingTheSameKeysInOppositeOrder() throws Exception {
        // 문서 1: 품목 A(LOT 900, 901 순) 다음 품목 B(LOT 950). 문서 2: 품목 B 먼저, A는 LOT 901, 900 순.
        service.createDelivery(TENANT, USER, payload(
                detail(MATERIAL_A, "2", lot(900L, "1"), lot(901L, "1")), detail(MATERIAL_B, "1", lot(950L, "1"))));
        List<String> first = lockedKeys(3);
        clearInvocations(ledgerDao);
        service.createDelivery(TENANT, USER, payload(
                detail(MATERIAL_B, "1", lot(950L, "1")), detail(MATERIAL_A, "2", lot(901L, "1"), lot(900L, "1"))));
        List<String> second = lockedKeys(3);

        // 정렬 키 = (창고, Location, 품목, LOT). 두 문서가 같은 행을 같은 순서로 잠그면 서로를 기다리는 순환이 생기지 않는다.
        List<String> expected = Arrays.asList(MATERIAL_A + "/900", MATERIAL_A + "/901", MATERIAL_B + "/950");
        assertThat(first).isEqualTo(expected);
        assertThat(second).isEqualTo(expected);
    }

    @Test
    void everyRowIsLockedBeforeAnyStockIsSubtracted() throws Exception {
        service.createDelivery(TENANT, USER, payload(
                detail(MATERIAL_A, "2", lot(901L, "1"), lot(900L, "1"))));

        org.mockito.InOrder order = inOrder(ledgerDao);
        order.verify(ledgerDao, times(2)).lockOnhandRow(anyMap());
        // 행마다 (조건부 차감 → 수불 기록)이 이어지므로 첫 차감 이후에는 잠금이 더 없어야 한다.
        order.verify(ledgerDao).subtractOnhand(anyMap());
        order.verify(ledgerDao).insertLedger(any());
        order.verify(ledgerDao).subtractOnhand(anyMap());
        order.verify(ledgerDao).insertLedger(any());
    }

    @Test
    void losingDocument_getsConflictFromTheConditionalDecrease_andLeavesNoLedger() throws Exception {
        // 판정 시점에는 충분해 보였지만(오래된 읽기) 조건부 차감이 실패하는 경쟁 상황: 409가 전파되고 기록은 없다.
        when(ledgerDao.subtractOnhand(anyMap())).thenReturn(0);

        assertThatThrownBy(() -> service.createDelivery(TENANT, USER,
                payload(detail(MATERIAL_A, "2", lot(900L, "2")))))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatus()).isEqualTo(HttpStatus.CONFLICT));
        verify(ledgerDao, never()).insertLedger(any());
        verify(ledgerDao, never()).addOnhand(anyMap());
    }

    private List<String> lockedKeys(int expectedLocks) throws Exception {
        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
        verify(ledgerDao, times(expectedLocks)).lockOnhandRow(captor.capture());
        List<String> keys = new ArrayList<String>();
        for (Map<String, Object> params : captor.getAllValues()) {
            keys.add(params.get("materialId") + "/" + params.get("lotId"));
        }
        return keys;
    }

    private static StockLotVO stockLot(long lotId) {
        StockLotVO lot = new StockLotVO();
        lot.setLotId(lotId);
        lot.setLocationCode("");
        lot.setAvailableQty(new BigDecimal("100"));
        return lot;
    }

    private static void stubDeliveryDao(SalesDeliveryDAO target) throws Exception {
        final AtomicLong detailIds = new AtomicLong(600L);
        final AtomicLong lotIds = new AtomicLong(7000L);
        when(target.existsActiveCustomer(anyMap())).thenReturn(true);
        when(target.existsActiveMaterial(anyMap())).thenReturn(true);
        when(target.existsActiveWarehouse(anyMap())).thenReturn(true);
        when(target.insertDeliveryHeader(anyMap())).thenReturn(501L);
        when(target.insertDeliveryDetail(anyMap())).thenAnswer(invocation -> Long.valueOf(detailIds.incrementAndGet()));
        when(target.insertDeliveryLot(anyMap())).thenAnswer(invocation -> Long.valueOf(lotIds.incrementAndGet()));
        when(target.adjustShippedQty(anyMap())).thenReturn(1);
        when(target.adjustPlanDeliveredQty(anyMap())).thenReturn(1);
        SalesDeliveryVO reloaded = new SalesDeliveryVO();
        reloaded.setCreatedBy(USER);
        when(target.selectDelivery(anyMap())).thenReturn(reloaded);
        when(target.selectDeliveryDetails(anyMap()))
                .thenReturn(Collections.<egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailVO>emptyList());
    }

    private static SalesDeliveryRequestVO payload(SalesDeliveryDetailRequestVO... details) {
        SalesDeliveryRequestVO payload = new SalesDeliveryRequestVO();
        payload.setDeliveryDt(DAY);
        payload.setDeliveryType("DIRECT");
        payload.setCustomerId(CUSTOMER);
        payload.setAllowStockPending(Boolean.FALSE);
        payload.setDetails(Arrays.asList(details));
        payload.setDecimalColumns(DecimalColumnContract.forDocument("sales.delivery"));
        return payload;
    }

    private static SalesDeliveryDetailRequestVO detail(long materialId, String qty, SalesDeliveryLotRequestVO... lots) {
        SalesDeliveryDetailRequestVO detail = new SalesDeliveryDetailRequestVO();
        detail.setMaterialId(materialId);
        detail.setDeliveryQty(new BigDecimal(qty));
        detail.setUnitPrice(new BigDecimal("100"));
        detail.setVatAmt(BigDecimal.ZERO);
        detail.setWarehouseId(WAREHOUSE);
        detail.setLots(Arrays.asList(lots));
        return detail;
    }

    private static SalesDeliveryDetailRequestVO saved(Long detailId, SalesDeliveryDetailRequestVO detail) {
        detail.setSalesDeliveryDetailId(detailId);
        return detail;
    }

    private static SalesDeliveryLotRequestVO lot(long lotId, String qty) {
        SalesDeliveryLotRequestVO lot = new SalesDeliveryLotRequestVO();
        lot.setLotId(lotId);
        lot.setQty(new BigDecimal(qty));
        return lot;
    }

    // ---------------------------------------------------------------- 격리 DB 실제 동시성

    /**
     * 격리 DB 전용. Spring 컨텍스트 없이 실제 매퍼·서비스·트랜잭션 프록시를 직접 조립한다.
     * 환경변수가 없으면 이 클래스 전체가 건너뛰어지며 DB 연결을 시도하지 않는다.
     */
    @Nested
    @EnabledIfEnvironmentVariable(named = "SALES_FLOW_TEST_URL", matches = PostgresIntegration.URL_PATTERN)
    @EnabledIfEnvironmentVariable(named = "SALES_FLOW_TEST_USER", matches = ".+")
    @EnabledIfEnvironmentVariable(named = "SALES_FLOW_TEST_PASSWORD", matches = ".+")
    class PostgresIntegration {
        static final String URL_PATTERN = "jdbc:postgresql://127\\.0\\.0\\.1:[0-9]+/s_erp_mcp_test";
        private static final long LOT_1 = 7200901L;
        private static final long LOT_2 = 7200902L;
        private static final long LOT_B = 7200903L;
        private static final int TIMEOUT_SECONDS = 60;

        private JdbcTemplate jdbc;
        private SalesDeliveryService transactional;
        private StockLedgerServiceImpl ledger;
        private StockStatusServiceImpl status;

        @BeforeEach
        void assemble() throws Exception {
            DataSource source = isolatedDataSource();
            jdbc = new JdbcTemplate(source);
            SqlSessionFactoryBean factory = new SqlSessionFactoryBean();
            factory.setDataSource(source);
            factory.setConfigLocation(new ClassPathResource("egovframework/mapper/config/mapper-config.xml"));
            String base = "egovframework/mapper/let/";
            factory.setMapperLocations(new Resource[] {
                new ClassPathResource(base + "sales/shipment/delivery/EgovSalesDelivery_SQL_postgresql.xml"),
                new ClassPathResource(base + "stock/ledger/EgovStockLedger_SQL_postgresql.xml"),
                new ClassPathResource(base + "stock/lot/EgovStockLot_SQL_postgresql.xml"),
                new ClassPathResource(base + "stock/status/EgovStockStatus_SQL_postgresql.xml")});
            SqlSessionFactory sessions = factory.getObject();
            SalesDeliveryDAO deliveryDao = new SalesDeliveryDAO();
            deliveryDao.setSqlSessionFactory(sessions);
            StockLedgerDAO ledgerDao = new StockLedgerDAO();
            ledgerDao.setSqlSessionFactory(sessions);
            StockLotDAO lotDao = new StockLotDAO();
            lotDao.setSqlSessionFactory(sessions);
            StockStatusDAO statusDao = new StockStatusDAO();
            statusDao.setSqlSessionFactory(sessions);
            ledger = new StockLedgerServiceImpl(ledgerDao);
            status = new StockStatusServiceImpl(statusDao);

            SystemPolicyService policy = mock(SystemPolicyService.class);
            Map<String, Object> rule = new HashMap<String, Object>();
            rule.put("places", 3);
            rule.put("rounding", "DOWN");
            when(policy.getGridDecimals(TENANT)).thenReturn(Collections.singletonMap("SALES", rule));
            when(policy.getStatementIssueMode(TENANT)).thenReturn("MANUAL");
            final AtomicLong numbers = new AtomicLong(1L);
            IdSequenceService sequences = mock(IdSequenceService.class);
            when(sequences.nextValue(anyString(), anyString(), anyString()))
                    .thenAnswer(invocation -> Long.valueOf(numbers.incrementAndGet()));
            SalesDeliveryServiceImpl target = new SalesDeliveryServiceImpl(deliveryDao, sequences,
                    mock(SalesDeliveryPlanService.class), policy, mock(SalesStatementServiceImpl.class),
                    mock(SystemChangeHistoryService.class), mock(SalesLineStatusService.class),
                    new SalesDeliveryStockCoordinator(deliveryDao,
                            new SalesDeliveryStockRecorder(ledger, new StockLotServiceImpl(lotDao))));
            ProxyFactory proxy = new ProxyFactory(target);
            proxy.addInterface(SalesDeliveryService.class);
            proxy.addAdvice(new TransactionInterceptor(new DataSourceTransactionManager(source),
                    new AnnotationTransactionAttributeSource()));
            transactional = (SalesDeliveryService) proxy.getProxy();
            reset();
        }

        @AfterEach
        void cleanUp() {
            if (jdbc != null) {
                clear();
            }
        }

        @Test
        void concurrentDeliveries_sameLot_serializeOrReturn409_noDeadlock() throws Exception {
            // 1) 같은 LOT(재고 10)에 6씩 동시에 출고: 하나는 성공, 다른 하나는 409. 마이너스 재고·교착이 없어야 한다.
            List<Object> outcomes = runConcurrently(
                    createCall(payload(detail(MATERIAL_A, "6", lot(LOT_1, "6")))),
                    createCall(payload(detail(MATERIAL_A, "6", lot(LOT_1, "6")))));
            assertThat(countSuccess(outcomes)).isEqualTo(1);
            assertThat(countConflict(outcomes)).isEqualTo(1);
            assertThat(onhand(LOT_1)).isEqualByComparingTo("4");

            // 2) 반대 입력 순서로 두 LOT을 동시에 출고: 정렬 잠금이라 둘 다 성공하고 교착이 없다.
            List<Object> opposite = runConcurrently(
                    createCall(payload(detail(MATERIAL_A, "2", lot(LOT_2, "1"), lot(LOT_1, "1")))),
                    createCall(payload(detail(MATERIAL_A, "2", lot(LOT_1, "1"), lot(LOT_2, "1")))));
            assertThat(countSuccess(opposite)).isEqualTo(2);
            assertThat(onhand(LOT_1)).isEqualByComparingTo("2");
            assertThat(onhand(LOT_2)).isEqualByComparingTo("8");

            assertThat(onhandLedgerMismatches()).isZero();
            assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM tb_stock_onhand WHERE tenant_id = ? AND stock_qty < 0",
                    Integer.class, TENANT)).isZero();
        }

        @Test
        void afterCreateAndCancel_onhandEqualsLedgerSum() throws Exception {
            SalesDeliveryVO created = transactional.createDelivery(TENANT, USER,
                    payload(detail(MATERIAL_A, "5", lot(LOT_1, "3"), lot(LOT_2, "2"))));
            assertThat(onhand(LOT_1)).isEqualByComparingTo("7");
            assertThat(onhand(LOT_2)).isEqualByComparingTo("8");
            assertThat(onhandLedgerMismatches()).isZero();

            // 수정: 수량·LOT 변경은 이전 출고를 반대분개한 뒤 새로 기록한다.
            transactional.updateDelivery(TENANT, USER, created.getSalesDeliveryId(),
                    payload(detail(MATERIAL_A, "4", lot(LOT_1, "4"))));
            assertThat(onhand(LOT_1)).isEqualByComparingTo("6");
            assertThat(onhand(LOT_2)).isEqualByComparingTo("10");
            assertThat(onhandLedgerMismatches()).isZero();

            // 취소(삭제): 재고가 처음(10, 10)으로 복구되고 수불부 합계와 같다.
            transactional.deleteDelivery(TENANT, USER, created.getSalesDeliveryId());
            assertThat(onhand(LOT_1)).isEqualByComparingTo("10");
            assertThat(onhand(LOT_2)).isEqualByComparingTo("10");
            assertThat(onhandLedgerMismatches()).isZero();
        }

        @Test
        void update_noteOnly_addsNoLedgerRows_andOnhandEqualsLedgerSum() throws Exception {
            // 사양서 20261210_001 A-16: 저장된 상세 ID로 맞춘 수정은 바뀐 행만 재고를 다시 반영한다.
            SalesDeliveryVO created = transactional.createDelivery(TENANT, USER,
                    payload(detail(MATERIAL_A, "3", lot(LOT_1, "3")), detail(MATERIAL_A, "2", lot(LOT_2, "2"))));
            Long first = created.getDetails().get(0).getSalesDeliveryDetailId();
            Long second = created.getDetails().get(1).getSalesDeliveryDetailId();
            int ledgerRows = deliveryLedgerRows();

            // 1) 비고만 수정: 수불 행 수 불변, 상세 ID 유지.
            SalesDeliveryRequestVO noteOnly = payload(saved(first, detail(MATERIAL_A, "3", lot(LOT_1, "3"))),
                    saved(second, detail(MATERIAL_A, "2", lot(LOT_2, "2"))));
            noteOnly.setRemark("note only");
            SalesDeliveryVO updated = transactional.updateDelivery(TENANT, USER, created.getSalesDeliveryId(), noteOnly);
            assertThat(deliveryLedgerRows()).isEqualTo(ledgerRows);
            assertThat(updated.getDetails()).extracting("salesDeliveryDetailId").containsExactly(first, second);
            assertThat(onhandLedgerMismatches()).isZero();

            // 2) 순서만 바꿈: line_no 재배치가 비지연 UNIQUE에 걸리지 않고 수불도 그대로다.
            SalesDeliveryVO reordered = transactional.updateDelivery(TENANT, USER, created.getSalesDeliveryId(),
                    payload(saved(second, detail(MATERIAL_A, "2", lot(LOT_2, "2"))),
                            saved(first, detail(MATERIAL_A, "3", lot(LOT_1, "3")))));
            assertThat(reordered.getDetails()).extracting("salesDeliveryDetailId").containsExactly(second, first);
            assertThat(deliveryLedgerRows()).isEqualTo(ledgerRows);
            assertThat(onhandLedgerMismatches()).isZero();

            // 3) 한 행 수량 변경: 그 행만 반대분개 1건 + 재기록 1건.
            transactional.updateDelivery(TENANT, USER, created.getSalesDeliveryId(),
                    payload(saved(second, detail(MATERIAL_A, "2", lot(LOT_2, "2"))),
                            saved(first, detail(MATERIAL_A, "4", lot(LOT_1, "4")))));
            assertThat(deliveryLedgerRows()).isEqualTo(ledgerRows + 2);
            assertThat(onhand(LOT_1)).isEqualByComparingTo("6");
            assertThat(onhand(LOT_2)).isEqualByComparingTo("8");
            assertThat(onhandLedgerMismatches()).isZero();
        }

        @Test
        void statusIdentity_openingPlusInMinusOutEqualsStock() throws Exception {
            // 기간(12-02~12-31) 안의 입고(12-03, 구매입고 5)와 출고(납품 12-05 4, 취소된 납품 3)를 만든다.
            post("PURCHASE_RECEIPT", LocalDate.of(2026, 12, 3), LOT_1, "5", 7200555L);
            SalesDeliveryVO kept = transactional.createDelivery(TENANT, USER,
                    payload(detail(MATERIAL_A, "4", lot(LOT_1, "4"))));
            SalesDeliveryVO cancelled = transactional.createDelivery(TENANT, USER,
                    payload(detail(MATERIAL_A, "3", lot(LOT_2, "3"))));
            transactional.deleteDelivery(TENANT, USER, cancelled.getSalesDeliveryId());
            assertThat(kept.getSalesDeliveryId()).isNotNull();

            StockStatusSearchVO search = new StockStatusSearchVO();
            search.setGroupBy("LOT");
            search.setPeriodFrom("2026-12-02");
            search.setPeriodTo("2026-12-31");
            search.setIncludeZero(true);
            StockStatusResultVO result = status.listStatus(TENANT, search);

            BigDecimal carry = BigDecimal.ZERO;
            BigDecimal in = BigDecimal.ZERO;
            BigDecimal out = BigDecimal.ZERO;
            for (StockStatusRowVO row : result.getRows()) {
                // 행마다 이월 + 입고 - 출고 = 재고 (출고에는 SALES_DELIVERY가 포함되어야 한다).
                assertThat(row.getCarryQty().add(row.getInQty()).subtract(row.getOutQty()))
                        .as("lot " + row.getLotId()).isEqualByComparingTo(row.getStockQty());
                carry = carry.add(row.getCarryQty());
                in = in.add(row.getInQty());
                out = out.add(row.getOutQty());
            }
            assertThat(carry).isEqualByComparingTo("20");
            assertThat(in).isEqualByComparingTo("5");
            // 출고 4(유지) + 3(취소 출고) - 3(취소 반대분개) = 4: 납품 출고가 출고 열에 들어간다.
            assertThat(out).isEqualByComparingTo("4");
            assertThat(carry.add(in).subtract(out)).isEqualByComparingTo(result.getTotalQty());
            assertThat(result.getTotalQty()).isEqualByComparingTo("21");
            assertThat(onhandLedgerMismatches()).isZero();
        }

        // ---- 도우미

        private Callable<Object> createCall(final SalesDeliveryRequestVO request) {
            return new Callable<Object>() {
                @Override
                public Object call() throws Exception {
                    return transactional.createDelivery(TENANT, USER, request);
                }
            };
        }

        /** 시작선에 맞춰 동시에 실행하고 제한 시간 안에 끝나지 않으면(교착) 실패한다. 결과는 반환값 또는 예외다. */
        @SafeVarargs
        private final List<Object> runConcurrently(final Callable<Object>... calls) throws Exception {
            ExecutorService pool = Executors.newFixedThreadPool(calls.length);
            final CountDownLatch ready = new CountDownLatch(calls.length);
            final CountDownLatch go = new CountDownLatch(1);
            try {
                List<Future<Object>> futures = new ArrayList<Future<Object>>();
                for (final Callable<Object> call : calls) {
                    futures.add(pool.submit(new Callable<Object>() {
                        @Override
                        public Object call() throws Exception {
                            ready.countDown();
                            go.await();
                            try {
                                return call.call();
                            } catch (Exception error) {
                                return error;
                            }
                        }
                    }));
                }
                assertThat(ready.await(TIMEOUT_SECONDS, TimeUnit.SECONDS)).isTrue();
                go.countDown();
                List<Object> outcomes = new ArrayList<Object>();
                for (Future<Object> future : futures) {
                    try {
                        outcomes.add(future.get(TIMEOUT_SECONDS, TimeUnit.SECONDS));
                    } catch (TimeoutException timeout) {
                        throw new AssertionError("deadlock suspected: a delivery did not finish", timeout);
                    }
                }
                return outcomes;
            } finally {
                pool.shutdownNow();
            }
        }

        private int countSuccess(List<Object> outcomes) {
            int count = 0;
            for (Object outcome : outcomes) {
                if (outcome instanceof SalesDeliveryVO) {
                    count++;
                }
            }
            return count;
        }

        private int countConflict(List<Object> outcomes) {
            int count = 0;
            for (Object outcome : outcomes) {
                if (outcome instanceof ResponseStatusException
                        && ((ResponseStatusException) outcome).getStatus() == HttpStatus.CONFLICT) {
                    count++;
                }
            }
            return count;
        }

        private int deliveryLedgerRows() {
            return jdbc.queryForObject("SELECT COUNT(*) FROM tb_stock_ledger WHERE tenant_id = ? "
                    + "AND source_type = 'SALES_DELIVERY'", Integer.class, TENANT);
        }

        private BigDecimal onhand(long lotId) {
            return jdbc.queryForObject("SELECT COALESCE(SUM(stock_qty), 0) FROM tb_stock_onhand "
                    + "WHERE tenant_id = ? AND lot_id = ?", BigDecimal.class, TENANT, lotId);
        }

        /** 현재고 행과 수불부 합계(부호 x 수량)가 다른 재고 단위 수. 0이어야 한다. */
        private int onhandLedgerMismatches() {
            return jdbc.queryForObject("SELECT COUNT(*) FROM tb_stock_onhand o WHERE o.tenant_id = ? "
                    + "AND o.stock_qty <> COALESCE((SELECT SUM(l.io_sign * l.io_qty) FROM tb_stock_ledger l "
                    + "WHERE l.tenant_id = o.tenant_id AND l.warehouse_id = o.warehouse_id "
                    + "AND l.location_code = o.location_code AND l.material_id = o.material_id "
                    + "AND l.lot_id = o.lot_id), 0)", Integer.class, TENANT);
        }

        private void post(String ioType, LocalDate postingDt, long lotId, String qty, long sourceId) throws Exception {
            StockPostRequestVO request = new StockPostRequestVO();
            request.setTenantId(TENANT);
            request.setPostingDt(postingDt);
            request.setIoType(ioType);
            request.setQty(new BigDecimal(qty));
            request.setWarehouseId(WAREHOUSE);
            request.setLocationCode("");
            request.setMaterialId(MATERIAL_A);
            request.setLotId(lotId);
            request.setSourceType(ioType);
            request.setSourceId(sourceId);
            request.setActorId(USER);
            ledger.post(request);
        }

        /** 테넌트 데이터를 비우고 품목·창고·LOT 2개를 만든 뒤 시작 재고(LOT당 10)를 12-01 기초로 넣는다. */
        private void reset() throws Exception {
            clear();
            jdbc.update("INSERT INTO tb_tenant(tenant_id, tenant_code, tenant_nm, admin_email, delivery_plan_mode, "
                    + "over_delivery_policy) VALUES (?, 'stock7200', 'stock', 'stock7200@example.test', 'AUTO', 'BLOCK')",
                    TENANT);
            jdbc.update("INSERT INTO tb_customer_info(customer_id, tenant_id, customer_code, customer_name, use_at) "
                    + "VALUES (?, ?, 'SC1', 'stock customer', 'Y')", CUSTOMER, TENANT);
            long[] materials = {MATERIAL_A, MATERIAL_B};
            for (int i = 0; i < materials.length; i++) {
                jdbc.update("INSERT INTO tb_material_info(material_id, tenant_id, material_code, material_name, "
                        + "material_type_code, unit) VALUES (?, ?, ?, ?, 'FG', 'EA')",
                        materials[i], TENANT, "SM" + i, "stock material " + i);
            }
            jdbc.update("INSERT INTO tb_warehouse(warehouse_id, tenant_id, warehouse_code, warehouse_name) "
                    + "VALUES (?, ?, 'SW1', 'stock warehouse')", WAREHOUSE, TENANT);
            jdbc.update("INSERT INTO tb_warehouse_location(tenant_id, warehouse_id, location_code, location_name, "
                    + "system_at, use_at) VALUES (?, ?, '', 'unassigned', 'Y', 'Y')", TENANT, WAREHOUSE);
            long[] lots = {LOT_1, LOT_2};
            for (int i = 0; i < lots.length; i++) {
                jdbc.update("INSERT INTO tb_material_lot(lot_id, tenant_id, material_id, lot_no, receipt_dt) "
                        + "VALUES (?, ?, ?, ?, DATE '2026-12-01')", lots[i], TENANT, MATERIAL_A, "SL" + i);
                post("OPENING", LocalDate.of(2026, 12, 1), lots[i], "10", 7200000L + i);
            }
        }

        private void clear() {
            String[] tables = {"tb_stock_ledger", "tb_stock_onhand", "tb_stock_closing", "tb_sales_delivery_lot_dt",
                "tb_sales_delivery_dt", "tb_sales_delivery_hd", "tb_material_lot", "tb_warehouse_location",
                "tb_warehouse", "tb_material_info", "tb_customer_info"};
            for (String table : tables) {
                jdbc.update("DELETE FROM " + table + " WHERE tenant_id = ?", TENANT);
            }
            jdbc.update("DELETE FROM tb_tenant WHERE tenant_id = ?", TENANT);
        }

        private DataSource isolatedDataSource() {
            String url = System.getenv("SALES_FLOW_TEST_URL");
            if (url == null || !url.matches(URL_PATTERN)) {
                throw new IllegalStateException("An isolated local test database is required");
            }
            String username = required("SALES_FLOW_TEST_USER");
            String password = required("SALES_FLOW_TEST_PASSWORD");
            if ("postgres".equalsIgnoreCase(username)) {
                throw new IllegalStateException("A dedicated non-superuser test role is required");
            }
            DriverManagerDataSource source = new DriverManagerDataSource(url, username, password);
            JdbcTemplate probe = new JdbcTemplate(source);
            if (!"s_erp_mcp_test".equals(probe.queryForObject("SELECT current_database()", String.class))) {
                throw new IllegalStateException("An isolated test database is required");
            }
            if (!username.equalsIgnoreCase(probe.queryForObject("SELECT current_user", String.class))) {
                throw new IllegalStateException("The configured isolated test role was not used");
            }
            if (!"127.0.0.1".equals(probe.queryForObject("SELECT host(inet_server_addr())", String.class))) {
                throw new IllegalStateException("The PostgreSQL integration test must use a local server");
            }
            return source;
        }

        private String required(String name) {
            String value = System.getenv(name);
            if (value == null || value.trim().isEmpty()) {
                throw new IllegalStateException(name + " is required");
            }
            return value;
        }
    }
}
