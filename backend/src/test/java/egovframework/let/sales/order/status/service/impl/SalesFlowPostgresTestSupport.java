package egovframework.let.sales.order.status.service.impl;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;
import javax.sql.DataSource;

import org.apache.ibatis.session.SqlSessionFactory;
import org.mybatis.spring.SqlSessionFactoryBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.EnableTransactionManagement;

import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.sales.order.create.domain.repository.SalesOrderDAO;
import egovframework.let.sales.order.create.service.impl.SalesOrderServiceImpl;
import egovframework.let.sales.order.status.domain.repository.SalesLineStatusDAO;
import egovframework.let.sales.order.status.service.SalesLineStatusService;
import egovframework.let.sales.revenue.closing.domain.repository.RevenueClosingDAO;
import egovframework.let.sales.revenue.closing.service.impl.RevenueClosingServiceImpl;
import egovframework.let.sales.shipment.delivery.domain.repository.SalesDeliveryDAO;
import egovframework.let.sales.shipment.delivery.service.impl.SalesDeliveryServiceImpl;
import egovframework.let.sales.shipment.deliveryplan.domain.repository.SalesDeliveryPlanDAO;
import egovframework.let.sales.shipment.deliveryplan.service.impl.SalesDeliveryPlanServiceImpl;
import egovframework.let.sales.shipment.statement.domain.repository.SalesStatementDAO;
import egovframework.let.sales.shipment.statement.service.impl.SalesStatementServiceImpl;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.policies.service.SystemPolicyService;

/**
 * 영업 흐름 통합 테스트용 격리 DB(s_erp_mcp_test) 조립. 환경변수가 없으면 테스트가 건너뛴다.
 * SALES_FLOW_TEST_URL(127.0.0.1의 s_erp_mcp_test), SALES_FLOW_TEST_USER(postgres 불가), SALES_FLOW_TEST_PASSWORD.
 */
final class SalesFlowPostgresTestSupport {
    static final String URL_PATTERN = "jdbc:postgresql://127\\.0\\.0\\.1:[0-9]+/s_erp_mcp_test";
    static final long TENANT = 7100L;
    static final String USER = "flow-user";

    private SalesFlowPostgresTestSupport() {
    }

    @Configuration
    @EnableTransactionManagement(proxyTargetClass = true)
    static class Config {
        private final AtomicLong sequence = new AtomicLong(1000L);

        @Bean
        egovframework.let.co.master.itempartnerprice.service.ItemPriceLookupService itemPriceLookupService() {
            return mock(egovframework.let.co.master.itempartnerprice.service.ItemPriceLookupService.class);
        }

        @Bean
        DataSource dataSource() {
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
            JdbcTemplate jdbc = new JdbcTemplate(source);
            if (!"s_erp_mcp_test".equals(jdbc.queryForObject("SELECT current_database()", String.class))) {
                throw new IllegalStateException("An isolated test database is required");
            }
            if (!username.equalsIgnoreCase(jdbc.queryForObject("SELECT current_user", String.class))) {
                throw new IllegalStateException("The configured isolated test role was not used");
            }
            if (!"127.0.0.1".equals(jdbc.queryForObject("SELECT host(inet_server_addr())", String.class))) {
                throw new IllegalStateException("The PostgreSQL integration test must use a local server");
            }
            return source;
        }

        /** EgovAbstractServiceImpl이 @Resource(name = "leaveaTrace")로 요구한다. */
        @Bean(name = "leaveaTrace")
        org.egovframe.rte.fdl.cmmn.trace.LeaveaTrace leaveaTrace() {
            return mock(org.egovframe.rte.fdl.cmmn.trace.LeaveaTrace.class);
        }

        @Bean
        PlatformTransactionManager transactionManager(DataSource source) {
            return new DataSourceTransactionManager(source);
        }

        @Bean(name = "sqlSession")
        SqlSessionFactory sqlSessionFactory(DataSource source) throws Exception {
            SqlSessionFactoryBean factory = new SqlSessionFactoryBean();
            factory.setDataSource(source);
            factory.setConfigLocation(new ClassPathResource("egovframework/mapper/config/mapper-config.xml"));
            String base = "egovframework/mapper/let/sales/";
            factory.setMapperLocations(new Resource[] {
                new ClassPathResource(base + "order/create/EgovSalesOrderCreate_SQL_postgresql.xml"),
                new ClassPathResource(base + "order/status/EgovSalesLineStatus_SQL_postgresql.xml"),
                new ClassPathResource(base + "shipment/deliveryplan/EgovSalesDeliveryPlan_SQL_postgresql.xml"),
                new ClassPathResource(base + "shipment/delivery/EgovSalesDelivery_SQL_postgresql.xml"),
                new ClassPathResource(base + "shipment/statement/EgovSalesStatement_SQL_postgresql.xml"),
                new ClassPathResource(base + "revenue/closing/EgovRevenueClosing_SQL_postgresql.xml")});
            return factory.getObject();
        }

        @Bean
        SalesOrderDAO salesOrderDAO(SqlSessionFactory factory) {
            SalesOrderDAO dao = new SalesOrderDAO();
            dao.setSqlSessionFactory(factory);
            return dao;
        }

        @Bean
        SalesLineStatusDAO salesLineStatusDAO(SqlSessionFactory factory) {
            SalesLineStatusDAO dao = new SalesLineStatusDAO();
            dao.setSqlSessionFactory(factory);
            return dao;
        }

        @Bean
        SalesDeliveryPlanDAO salesDeliveryPlanDAO(SqlSessionFactory factory) {
            SalesDeliveryPlanDAO dao = new SalesDeliveryPlanDAO();
            dao.setSqlSessionFactory(factory);
            return dao;
        }

        @Bean
        SalesDeliveryDAO salesDeliveryDAO(SqlSessionFactory factory) {
            SalesDeliveryDAO dao = new SalesDeliveryDAO();
            dao.setSqlSessionFactory(factory);
            return dao;
        }

        @Bean
        SalesStatementDAO salesStatementDAO(SqlSessionFactory factory) {
            SalesStatementDAO dao = new SalesStatementDAO();
            dao.setSqlSessionFactory(factory);
            return dao;
        }

        @Bean
        RevenueClosingDAO revenueClosingDAO(SqlSessionFactory factory) {
            RevenueClosingDAO dao = new RevenueClosingDAO();
            dao.setSqlSessionFactory(factory);
            return dao;
        }

        @Bean
        IdSequenceService idSequenceService() throws Exception {
            IdSequenceService mock = mock(IdSequenceService.class);
            when(mock.nextValue(anyString(), anyString(), anyString()))
                    .thenAnswer(invocation -> Long.valueOf(sequence.incrementAndGet()));
            return mock;
        }

        @Bean
        SystemPolicyService systemPolicyService() throws Exception {
            SystemPolicyService mock = mock(SystemPolicyService.class);
            Map<String, Object> rule = new HashMap<String, Object>();
            rule.put("places", 3);
            rule.put("rounding", "DOWN");
            when(mock.getGridDecimals(TENANT)).thenReturn(Collections.singletonMap("SALES", rule));
            when(mock.getStatementIssueMode(TENANT)).thenReturn("MANUAL");
            return mock;
        }

        @Bean
        SystemChangeHistoryService systemChangeHistoryService() {
            return mock(SystemChangeHistoryService.class);
        }

        @Bean
        SalesDeliveryPlanServiceImpl salesDeliveryPlanService(SalesDeliveryPlanDAO dao, IdSequenceService sequences,
                SystemPolicyService policy, SystemChangeHistoryService history,
                SalesLineStatusService lineStatus) {
            return new SalesDeliveryPlanServiceImpl(dao, sequences, policy, history, lineStatus);
        }

        @Bean
        SalesOrderServiceImpl salesOrderService(SalesOrderDAO dao, IdSequenceService sequences,
                SalesDeliveryPlanServiceImpl plans, SystemPolicyService policy, SystemChangeHistoryService history,
                SalesLineStatusService lineStatus,
                egovframework.let.co.master.itempartnerprice.service.ItemPriceLookupService priceLookup) {
            return new SalesOrderServiceImpl(dao, sequences, plans, policy, history, lineStatus, priceLookup);
        }

        @Bean
        SalesStatementServiceImpl salesStatementService(SalesStatementDAO dao, IdSequenceService sequences,
                SystemPolicyService policy, SystemChangeHistoryService history,
                SalesLineStatusService lineStatus) {
            return new SalesStatementServiceImpl(dao, sequences, policy, history, lineStatus);
        }

        @Bean
        SalesDeliveryServiceImpl salesDeliveryService(SalesDeliveryDAO dao, IdSequenceService sequences,
                SalesDeliveryPlanServiceImpl plans, SystemPolicyService policy, SalesStatementServiceImpl statements,
                SystemChangeHistoryService history, SalesLineStatusService lineStatus) {
            // 영업 흐름 검증용: 납품은 재고 미처리(동의)로 저장하므로 재고 기록기는 호출되지 않는다.
            return new SalesDeliveryServiceImpl(dao, sequences, plans, policy, statements, history, lineStatus,
                    new egovframework.let.sales.shipment.delivery.service.impl.SalesDeliveryStockCoordinator(dao,
                            mock(egovframework.let.sales.shipment.delivery.service.impl.SalesDeliveryStockRecorder.class)));
        }

        @Bean
        RevenueClosingServiceImpl revenueClosingService(RevenueClosingDAO dao, SalesStatementServiceImpl statements,
                SalesLineStatusService lineStatus) {
            return new RevenueClosingServiceImpl(dao, statements, lineStatus);
        }

        @Bean
        SalesLineStatusService salesLineStatusService(SalesLineStatusDAO dao) {
            return new SalesLineStatusServiceImpl(dao);
        }

        private static String required(String name) {
            String value = System.getenv(name);
            if (value == null || value.trim().isEmpty()) {
                throw new IllegalStateException(name + " is required");
            }
            return value;
        }
    }
}
