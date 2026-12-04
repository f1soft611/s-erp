package egovframework.let.sales.order.status.service.impl;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

import egovframework.let.sales.order.create.domain.model.SalesOrderVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryVO;

/**
 * 백필 SQL(20261204_003)과 서버 재계산 서비스는 같은 규칙이어야 한다.
 * 서비스로 만든 상태를 망가뜨린 뒤 SQL을 실행했을 때 같은 값으로 복원되는지 비교한다.
 */
@EnabledIfEnvironmentVariable(named = "SALES_FLOW_TEST_URL", matches = SalesFlowPostgresTestSupport.URL_PATTERN)
class SalesLineStatusBackfillPostgresIntegrationTest extends SalesFlowFixture {
    private static final String SCRIPT = "DATABASE/20261204/20261204_003_backfill_sales_order_line_status.sql";

    private Long deliveryDetailId(SalesDeliveryVO delivery) {
        return jdbc.queryForObject(
                "SELECT sales_delivery_detail_id FROM tb_sales_delivery_dt WHERE sales_delivery_id = ?",
                Long.class, delivery.getSalesDeliveryId());
    }

    private List<String> snapshot(List<Long> orderIds) {
        List<String> rows = new ArrayList<String>();
        for (Long orderId : orderIds) {
            rows.add(orderId + ":" + headerStatus(orderId) + ":" + lineStatuses(orderId));
        }
        return rows;
    }

    @Test
    void backfillSqlReproducesTheStatesTheServiceComputed() throws Exception {
        List<Long> orders = new ArrayList<Long>();

        long planned = createOrder("10").getSalesOrderId();
        orders.add(planned);

        long partial = createOrder("10").getSalesOrderId();
        deliver(partial, planOf(partial).getDetails().get(0), "4");
        orders.add(partial);

        long shipped = createOrder("10").getSalesOrderId();
        deliver(shipped, planOf(shipped).getDetails().get(0), "10");
        orders.add(shipped);

        long statemented = createOrder("10").getSalesOrderId();
        SalesDeliveryVO statementDelivery = deliver(statemented, planOf(statemented).getDetails().get(0), "10");
        issueStatement(statementDelivery.getSalesDeliveryId());
        orders.add(statemented);

        long closed = createOrder("10").getSalesOrderId();
        SalesDeliveryVO closedDelivery = deliver(closed, planOf(closed).getDetails().get(0), "10");
        closeDetails(deliveryDetailId(closedDelivery));
        orders.add(closed);

        SalesOrderVO twoLines = createOrder("10", "5");
        long mixed = twoLines.getSalesOrderId();
        deliver(mixed, planOf(mixed).getDetails().get(0), "10");
        orders.add(mixed);

        List<String> expected = snapshot(orders);
        assertThat(expected).hasSize(6);
        assertThat(lineStatuses(partial)).containsExactly("부분출하");
        assertThat(lineStatuses(closed)).containsExactly("매출마감");
        assertThat(headerStatus(mixed)).isEqualTo("수주등록");

        jdbc.update("UPDATE tb_sales_order_dt SET line_status = '대기' WHERE tenant_id = ?", SalesFlowPostgresTestSupport.TENANT);
        jdbc.update("UPDATE tb_sales_order_hd SET status = '수주등록' WHERE tenant_id = ?", SalesFlowPostgresTestSupport.TENANT);
        assertThat(snapshot(orders)).isNotEqualTo(expected);

        String script = new String(Files.readAllBytes(Paths.get(SCRIPT)), StandardCharsets.UTF_8);
        jdbc.execute(script);

        assertThat(snapshot(orders)).isEqualTo(expected);

        // 멱등: 다시 실행해도 같은 결과
        jdbc.execute(script);
        assertThat(snapshot(orders)).isEqualTo(expected);
    }
}
