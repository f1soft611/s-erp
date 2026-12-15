package egovframework.let.sales.order.status.service.impl;

import static egovframework.let.sales.order.status.service.impl.SalesFlowPostgresTestSupport.TENANT;
import static egovframework.let.sales.order.status.service.impl.SalesFlowPostgresTestSupport.USER;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.sales.order.create.domain.model.SalesOrderVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryVO;
import egovframework.let.sales.shipment.deliveryplan.domain.model.SalesDeliveryPlanVO;

/**
 * 단계 간 삭제·수정 차단: 명세서 발행/매출마감된 출하는 먼저 되돌려야 하고, 차단 시 상태는 바뀌지 않는다.
 */
@EnabledIfEnvironmentVariable(named = "SALES_FLOW_TEST_URL", matches = SalesFlowPostgresTestSupport.URL_PATTERN)
class SalesFlowGuardPostgresIntegrationTest extends SalesFlowFixture {

    private Long deliveryDetailId(SalesDeliveryVO delivery) throws Exception {
        return deliveries.getDelivery(TENANT, USER, delivery.getSalesDeliveryId()).getDetails().get(0)
                .getSalesDeliveryDetailId();
    }

    private Long statementIdOf(long deliveryDetailId) {
        return jdbc.queryForObject(
                "SELECT s.sales_statement_id FROM tb_sales_statement_dt s WHERE s.sales_delivery_detail_id = ?",
                Long.class, deliveryDetailId);
    }

    private void assertConflict(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOf(ResponseStatusException.class)
                .satisfies(error -> assertThat(((ResponseStatusException) error).getStatus())
                        .isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void aDeliveryWithAStatementCannotBeDeleted() throws Exception {
        SalesOrderVO order = createOrder("10");
        long orderId = order.getSalesOrderId();
        SalesDeliveryVO delivery = deliver(orderId, planOf(orderId).getDetails().get(0), "10");
        issueStatement(delivery.getSalesDeliveryId());

        assertConflict(() -> deliveries.deleteDelivery(TENANT, USER, delivery.getSalesDeliveryId()));

        assertThat(lineStatuses(orderId)).containsExactly("명세서발행");
    }

    @Test
    void aDeliveryWithAnAutoIssuedStatementIsDeletedTogetherWithIt() throws Exception {
        SalesOrderVO order = createOrder("10");
        long orderId = order.getSalesOrderId();
        SalesDeliveryVO delivery = deliver(orderId, planOf(orderId).getDetails().get(0), "10");
        statements.createAutoIssued(TENANT, USER, delivery.getSalesDeliveryId(), DAY.plusDays(6).toString(),
                "출하등록 자동 발행");
        Long detailId = deliveryDetailId(delivery);
        Long statementId = statementIdOf(detailId);

        deliveries.deleteDelivery(TENANT, USER, delivery.getSalesDeliveryId());

        assertThat(jdbc.queryForObject("SELECT use_at FROM tb_sales_statement_hd WHERE sales_statement_id = ?",
                String.class, statementId)).isEqualTo("N");
        assertThat(lineStatuses(orderId)).containsExactly("출하계획");
    }

    @Test
    void aClosedDeliveryWithAnAutoIssuedStatementCannotBeDeletedAndKeepsTheStatement() throws Exception {
        SalesOrderVO order = createOrder("10");
        long orderId = order.getSalesOrderId();
        SalesDeliveryVO delivery = deliver(orderId, planOf(orderId).getDetails().get(0), "10");
        statements.createAutoIssued(TENANT, USER, delivery.getSalesDeliveryId(), DAY.plusDays(6).toString(),
                "출하등록 자동 발행");
        Long detailId = deliveryDetailId(delivery);
        Long statementId = statementIdOf(detailId);
        closeDetails(detailId);

        assertConflict(() -> deliveries.deleteDelivery(TENANT, USER, delivery.getSalesDeliveryId()));

        assertThat(jdbc.queryForObject("SELECT use_at FROM tb_sales_statement_hd WHERE sales_statement_id = ?",
                String.class, statementId)).isEqualTo("Y");
    }

    @Test
    void aClosedDeliveryCannotBeDeleted() throws Exception {
        SalesOrderVO order = createOrder("10");
        long orderId = order.getSalesOrderId();
        SalesDeliveryVO delivery = deliver(orderId, planOf(orderId).getDetails().get(0), "10");
        closeDetails(deliveryDetailId(delivery));

        assertConflict(() -> deliveries.deleteDelivery(TENANT, USER, delivery.getSalesDeliveryId()));

        assertThat(lineStatuses(orderId)).containsExactly("매출마감");
    }

    @Test
    void aStatementWithAClosedDetailCannotBeDeleted() throws Exception {
        SalesOrderVO order = createOrder("10");
        long orderId = order.getSalesOrderId();
        SalesDeliveryVO delivery = deliver(orderId, planOf(orderId).getDetails().get(0), "10");
        Long detailId = deliveryDetailId(delivery);
        closeDetails(detailId);
        Long statementId = statementIdOf(detailId);

        assertConflict(() -> statements.delete(TENANT, USER, statementId));

        assertThat(lineStatuses(orderId)).containsExactly("매출마감");
    }

    @Test
    void aStatementWithoutClosingCanBeDeletedAndTheLineFallsBack() throws Exception {
        SalesOrderVO order = createOrder("10");
        long orderId = order.getSalesOrderId();
        SalesDeliveryVO delivery = deliver(orderId, planOf(orderId).getDetails().get(0), "10");
        issueStatement(delivery.getSalesDeliveryId());
        Long statementId = statementIdOf(deliveryDetailId(delivery));

        statements.delete(TENANT, USER, statementId);

        assertThat(lineStatuses(orderId)).containsExactly("출하완료");
    }

    @Test
    void aDeliveryWithAStatementCannotBeChanged() throws Exception {
        SalesOrderVO order = createOrder("10");
        long orderId = order.getSalesOrderId();
        SalesDeliveryVO delivery = deliver(orderId, planOf(orderId).getDetails().get(0), "10");
        issueStatement(delivery.getSalesDeliveryId());

        assertConflict(() -> changeDelivery(delivery.getSalesDeliveryId(), orderId,
                planOf(orderId).getDetails().get(0), "4"));

        assertThat(lineStatuses(orderId)).containsExactly("명세서발행");
    }

    @Test
    void deletingOneOfTwoSplitDeliveriesRevertsOnlyTheShippedQuantity() throws Exception {
        SalesOrderVO order = createOrder("10");
        long orderId = order.getSalesOrderId();
        long orderDetailId = order.getDetails().get(0).getSalesOrderDetailId();
        SalesDeliveryPlanVO split = splitFirstPlanLine(orderId, "6");
        SalesDeliveryVO first = deliver(orderId, lineOf(split, orderDetailId, 0), "6");
        deliver(orderId, lineOf(split, orderDetailId, 1), "4");
        assertThat(lineStatuses(orderId)).containsExactly("출하완료");

        deliveries.deleteDelivery(TENANT, USER, first.getSalesDeliveryId());

        assertThat(lineStatuses(orderId)).containsExactly("부분출하");
        assertThat(headerStatus(orderId)).isEqualTo("수주등록");
    }

    @Test
    void aShippedOrderCannotBeEditedOrDeleted() throws Exception {
        SalesOrderVO order = createOrder("10");
        long orderId = order.getSalesOrderId();
        deliver(orderId, planOf(orderId).getDetails().get(0), "10");
        assertThat(headerStatus(orderId)).isEqualTo("출하완료");

        assertConflict(() -> orders.deleteOrder(TENANT, USER, orderId));

        List<String> statuses = lineStatuses(orderId);
        assertThat(statuses).containsExactly("출하완료");
    }

    private void cancelClosing(Long... deliveryDetailIds) throws Exception {
        egovframework.let.sales.revenue.closing.domain.model.RevenueClosingCloseRequestVO request =
                new egovframework.let.sales.revenue.closing.domain.model.RevenueClosingCloseRequestVO();
        request.setSalesDeliveryDetailIds(java.util.Arrays.asList(deliveryDetailIds));
        closing.cancelClose(TENANT, USER, request);
    }

    @Test
    void cancellingTheClosingBringsTheLineBackToStatementIssued() throws Exception {
        SalesOrderVO order = createOrder("10");
        long orderId = order.getSalesOrderId();
        SalesDeliveryVO delivery = deliver(orderId, planOf(orderId).getDetails().get(0), "10");
        Long detailId = deliveryDetailId(delivery);
        closeDetails(detailId);
        assertThat(lineStatuses(orderId)).containsExactly("매출마감");

        cancelClosing(detailId);

        assertThat(lineStatuses(orderId)).containsExactly("명세서발행");
        assertThat(headerStatus(orderId)).isEqualTo("출하완료");
    }

    @Test
    void cancellingAnOpenDetailIsRejected() throws Exception {
        SalesOrderVO order = createOrder("10");
        long orderId = order.getSalesOrderId();
        SalesDeliveryVO delivery = deliver(orderId, planOf(orderId).getDetails().get(0), "10");
        Long detailId = deliveryDetailId(delivery);

        assertConflict(() -> cancelClosing(detailId));

        assertThat(lineStatuses(orderId)).containsExactly("출하완료");
    }

    @Test
    void afterCancellingTheClosingTheStatementAndThenTheDeliveryCanBeDeleted() throws Exception {
        SalesOrderVO order = createOrder("10");
        long orderId = order.getSalesOrderId();
        SalesDeliveryVO delivery = deliver(orderId, planOf(orderId).getDetails().get(0), "10");
        Long detailId = deliveryDetailId(delivery);
        closeDetails(detailId);
        cancelClosing(detailId);
        statements.delete(TENANT, USER, statementIdOf(detailId));
        deliveries.deleteDelivery(TENANT, USER, delivery.getSalesDeliveryId());

        assertThat(lineStatuses(orderId)).containsExactly("출하계획");
    }
}
