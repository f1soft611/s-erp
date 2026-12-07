package egovframework.let.sales.order.status.service.impl;

import static egovframework.let.sales.order.status.service.impl.SalesFlowPostgresTestSupport.TENANT;
import static egovframework.let.sales.order.status.service.impl.SalesFlowPostgresTestSupport.USER;
import static org.assertj.core.api.Assertions.assertThat;


import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

import egovframework.let.sales.order.create.domain.model.SalesOrderVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryVO;
import egovframework.let.sales.shipment.deliveryplan.domain.model.SalesDeliveryPlanDetailVO;
import egovframework.let.sales.shipment.deliveryplan.domain.model.SalesDeliveryPlanVO;

/**
 * 수주 → 출하계획 → 출하 → 거래명세서 → 매출마감 흐름의 라인 상태를 격리 DB에서 실제 데이터로 점검한다.
 */
@EnabledIfEnvironmentVariable(named = "SALES_FLOW_TEST_URL", matches = SalesFlowPostgresTestSupport.URL_PATTERN)
class SalesLineStatusFlowPostgresIntegrationTest extends SalesFlowFixture {

    private Long deliveryDetailId(SalesDeliveryVO delivery) throws Exception {
        return deliveries.getDelivery(TENANT, USER, delivery.getSalesDeliveryId()).getDetails().get(0)
                .getSalesDeliveryDetailId();
    }

    @Test
    void singleLineMovesThroughEveryStage() throws Exception {
        SalesOrderVO order = createOrder("10");
        long orderId = order.getSalesOrderId();
        assertThat(lineStatuses(orderId)).containsExactly("출하계획");
        assertThat(headerStatus(orderId)).isEqualTo("수주등록");

        SalesDeliveryPlanDetailVO planLine = planOf(orderId).getDetails().get(0);
        SalesDeliveryVO delivery = deliver(orderId, planLine, "10");
        assertThat(lineStatuses(orderId)).containsExactly("출하완료");
        assertThat(headerStatus(orderId)).isEqualTo("출하완료");

        issueStatement(delivery.getSalesDeliveryId());
        assertThat(lineStatuses(orderId)).containsExactly("명세서발행");

        closeDetails(deliveryDetailId(delivery));
        assertThat(lineStatuses(orderId)).containsExactly("매출마감");
        assertThat(headerStatus(orderId)).isEqualTo("출하완료");
    }

    @Test
    void linesOfOneOrderProgressIndependently() throws Exception {
        SalesOrderVO order = createOrder("10", "5");
        long orderId = order.getSalesOrderId();
        SalesDeliveryPlanVO plan = planOf(orderId);
        long firstLine = order.getDetails().get(0).getSalesOrderDetailId();

        deliver(orderId, lineOf(plan, firstLine, 0), "10");

        assertThat(lineStatuses(orderId)).containsExactly("출하완료", "출하계획");
        assertThat(headerStatus(orderId)).isEqualTo("수주등록");
    }

    @Test
    void splitPlanSplitDeliveryAndPerDeliveryStatements() throws Exception {
        SalesOrderVO order = createOrder("10");
        long orderId = order.getSalesOrderId();
        long orderDetailId = order.getDetails().get(0).getSalesOrderDetailId();

        SalesDeliveryPlanVO split = splitFirstPlanLine(orderId, "6");
        assertThat(split.getDetails()).hasSize(2);
        assertThat(lineStatuses(orderId)).containsExactly("출하계획");

        SalesDeliveryVO first = deliver(orderId, lineOf(split, orderDetailId, 0), "6");
        assertThat(lineStatuses(orderId)).containsExactly("부분출하");
        assertThat(headerStatus(orderId)).isEqualTo("수주등록");

        SalesDeliveryVO second = deliver(orderId, lineOf(split, orderDetailId, 1), "4");
        assertThat(lineStatuses(orderId)).containsExactly("출하완료");
        assertThat(headerStatus(orderId)).isEqualTo("출하완료");

        issueStatement(first.getSalesDeliveryId());
        assertThat(lineStatuses(orderId)).containsExactly("출하완료");
        issueStatement(second.getSalesDeliveryId());
        assertThat(lineStatuses(orderId)).containsExactly("명세서발행");

        closeDetails(deliveryDetailId(first));
        assertThat(lineStatuses(orderId)).containsExactly("명세서발행");
        closeDetails(deliveryDetailId(second));
        assertThat(lineStatuses(orderId)).containsExactly("매출마감");
    }

    @Test
    void closingWithoutStatementIssuesOneAndClosesTheLine() throws Exception {
        SalesOrderVO order = createOrder("10");
        long orderId = order.getSalesOrderId();
        SalesDeliveryVO delivery = deliver(orderId, planOf(orderId).getDetails().get(0), "10");

        closeDetails(deliveryDetailId(delivery));

        assertThat(lineStatuses(orderId)).containsExactly("매출마감");
    }

    @Test
    void deletingTheOnlyDeliveryBringsLineAndHeaderBack() throws Exception {
        SalesOrderVO order = createOrder("10");
        long orderId = order.getSalesOrderId();
        SalesDeliveryVO delivery = deliver(orderId, planOf(orderId).getDetails().get(0), "10");
        assertThat(headerStatus(orderId)).isEqualTo("출하완료");

        deliveries.deleteDelivery(TENANT, USER, delivery.getSalesDeliveryId());

        assertThat(lineStatuses(orderId)).containsExactly("출하계획");
        assertThat(headerStatus(orderId)).isEqualTo("수주등록");
    }

    @Test
    void reducingTheDeliveryQuantityReopensTheOrder() throws Exception {
        SalesOrderVO order = createOrder("10");
        long orderId = order.getSalesOrderId();
        SalesDeliveryPlanDetailVO planLine = planOf(orderId).getDetails().get(0);
        SalesDeliveryVO delivery = deliver(orderId, planLine, "10");
        assertThat(headerStatus(orderId)).isEqualTo("출하완료");

        changeDelivery(delivery.getSalesDeliveryId(), orderId, planLine, "8");

        assertThat(lineStatuses(orderId)).containsExactly("부분출하");
        assertThat(headerStatus(orderId)).isEqualTo("수주등록");
    }
}
