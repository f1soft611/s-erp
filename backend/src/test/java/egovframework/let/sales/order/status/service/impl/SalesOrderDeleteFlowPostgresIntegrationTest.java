package egovframework.let.sales.order.status.service.impl;

import static egovframework.let.sales.order.status.service.impl.SalesFlowPostgresTestSupport.TENANT;
import static egovframework.let.sales.order.status.service.impl.SalesFlowPostgresTestSupport.USER;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.DecimalColumnContract;
import egovframework.let.sales.order.create.domain.model.SalesOrderVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryVO;
import egovframework.let.sales.shipment.deliveryplan.domain.model.SalesDeliveryPlanDetailRequestVO;
import egovframework.let.sales.shipment.deliveryplan.domain.model.SalesDeliveryPlanDetailVO;
import egovframework.let.sales.shipment.deliveryplan.domain.model.SalesDeliveryPlanRequestVO;
import egovframework.let.sales.shipment.deliveryplan.domain.model.SalesDeliveryPlanVO;

/**
 * 수주 삭제 규칙: 출하에 쓰인 계획·출하가 있을 때만 막고, 미사용 계획(분할 포함)은 삭제와 함께 정리한다.
 */
@EnabledIfEnvironmentVariable(named = "SALES_FLOW_TEST_URL", matches = SalesFlowPostgresTestSupport.URL_PATTERN)
class SalesOrderDeleteFlowPostgresIntegrationTest extends SalesFlowFixture {
    private static final String BLOCK_MESSAGE = "출하된 계획이 있어 삭제할 수 없습니다. 출하를 먼저 삭제해 주세요.";

    private int activeOrders(long orderId) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM tb_sales_order_hd WHERE sales_order_id = ? AND use_at = 'Y'",
                Integer.class, orderId);
    }

    private int planLines(long orderId) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM tb_sales_delivery_plan_dt WHERE sales_order_id = ?",
                Integer.class, orderId);
    }

    private int activePlanHeaders() {
        return jdbc.queryForObject("SELECT COUNT(*) FROM tb_sales_delivery_plan_hd WHERE tenant_id = ? AND use_at = 'Y'",
                Integer.class, TENANT);
    }

    @Test
    void autoOrderWithAnUnusedAutomaticPlanCanBeDeleted() throws Exception {
        long orderId = createOrder("10").getSalesOrderId();
        assertThat(planLines(orderId)).isEqualTo(1);

        orders.deleteOrder(TENANT, USER, orderId);

        assertThat(activeOrders(orderId)).isZero();
        assertThat(planLines(orderId)).isZero();
        assertThat(activePlanHeaders()).isZero();
    }

    @Test
    void anUnusedSplitPlanIsRemovedWithTheOrder() throws Exception {
        long orderId = createOrder("10").getSalesOrderId();
        assertThat(splitFirstPlanLine(orderId, "6").getDetails()).hasSize(2);

        orders.deleteOrder(TENANT, USER, orderId);

        assertThat(activeOrders(orderId)).isZero();
        assertThat(planLines(orderId)).isZero();
        assertThat(activePlanHeaders()).isZero();
    }

    @Test
    void aSplitPlanLineUsedByADeliveryBlocksTheDeletion() throws Exception {
        SalesOrderVO order = createOrder("10");
        long orderId = order.getSalesOrderId();
        SalesDeliveryPlanVO split = splitFirstPlanLine(orderId, "6");
        deliver(orderId, lineOf(split, order.getDetails().get(0).getSalesOrderDetailId(), 0), "6");

        assertThatThrownBy(() -> orders.deleteOrder(TENANT, USER, orderId))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining(BLOCK_MESSAGE)
                .satisfies(error -> assertThat(((ResponseStatusException) error).getStatus())
                        .isEqualTo(HttpStatus.CONFLICT));

        assertThat(activeOrders(orderId)).isEqualTo(1);
        assertThat(planLines(orderId)).isEqualTo(2);
    }

    @Test
    void anOrderCanBeDeletedAfterItsOnlyDeliveryWasDeleted() throws Exception {
        long orderId = createOrder("10").getSalesOrderId();
        SalesDeliveryVO delivery = deliver(orderId, planOf(orderId).getDetails().get(0), "10");
        deliveries.deleteDelivery(TENANT, USER, delivery.getSalesDeliveryId());

        orders.deleteOrder(TENANT, USER, orderId);

        assertThat(activeOrders(orderId)).isZero();
        assertThat(activePlanHeaders()).isZero();
    }

    @Test
    void aSharedManualPlanKeepsItsHeaderForTheOtherOrder() throws Exception {
        useMode("MANUAL");
        SalesOrderVO first = createOrder("10");
        SalesOrderVO second = createOrder("5");
        SalesDeliveryPlanRequestVO request = new SalesDeliveryPlanRequestVO();
        List<SalesDeliveryPlanDetailRequestVO> lines = new ArrayList<SalesDeliveryPlanDetailRequestVO>();
        lines.add(planLine(null, first.getSalesOrderId(), first.getDetails().get(0).getSalesOrderDetailId(),
                DAY.plusDays(3), new BigDecimal("10")));
        lines.add(planLine(null, second.getSalesOrderId(), second.getDetails().get(0).getSalesOrderDetailId(),
                DAY.plusDays(3), new BigDecimal("5")));
        request.setDetails(lines);
        request.setDecimalColumns(DecimalColumnContract.forDocument("sales.deliveryPlan"));
        plans.create(TENANT, USER, request);

        orders.deleteOrder(TENANT, USER, first.getSalesOrderId());

        assertThat(activeOrders(first.getSalesOrderId())).isZero();
        assertThat(planLines(first.getSalesOrderId())).isZero();
        assertThat(planLines(second.getSalesOrderId())).isEqualTo(1);
        assertThat(activePlanHeaders()).isEqualTo(1);
    }

    private SalesDeliveryPlanVO sharedManualPlan(SalesOrderVO first, SalesOrderVO second) throws Exception {
        useMode("MANUAL");
        SalesDeliveryPlanRequestVO request = new SalesDeliveryPlanRequestVO();
        List<SalesDeliveryPlanDetailRequestVO> lines = new ArrayList<SalesDeliveryPlanDetailRequestVO>();
        lines.add(planLine(null, first.getSalesOrderId(), first.getDetails().get(0).getSalesOrderDetailId(),
                DAY.plusDays(3), new BigDecimal("10")));
        lines.add(planLine(null, second.getSalesOrderId(), second.getDetails().get(0).getSalesOrderDetailId(),
                DAY.plusDays(3), new BigDecimal("5")));
        request.setDetails(lines);
        request.setDecimalColumns(DecimalColumnContract.forDocument("sales.deliveryPlan"));
        return plans.create(TENANT, USER, request);
    }

    private SalesDeliveryPlanDetailVO planLineOfOrder(SalesDeliveryPlanVO plan, long orderId) {
        for (SalesDeliveryPlanDetailVO detail : plan.getDetails()) {
            if (detail.getSalesOrderId().longValue() == orderId) {
                return detail;
            }
        }
        throw new IllegalStateException("plan line of order " + orderId + " not found");
    }

    @Test
    void aSharedManualPlanCanStillBeEditedAfterOneOfItsOrdersWasFullyShipped() throws Exception {
        useMode("MANUAL");
        SalesOrderVO first = createOrder("10");
        SalesOrderVO second = createOrder("5");
        SalesDeliveryPlanVO plan = sharedManualPlan(first, second);
        deliver(first.getSalesOrderId(), planLineOfOrder(plan, first.getSalesOrderId()), "10");
        assertThat(headerStatus(first.getSalesOrderId())).isEqualTo("출하완료");

        SalesDeliveryPlanVO current = plans.get(TENANT, USER, plan.getSalesDeliveryPlanId());
        SalesDeliveryPlanDetailVO shippedLine = planLineOfOrder(current, first.getSalesOrderId());
        SalesDeliveryPlanDetailVO openLine = planLineOfOrder(current, second.getSalesOrderId());
        SalesDeliveryPlanRequestVO request = new SalesDeliveryPlanRequestVO();
        List<SalesDeliveryPlanDetailRequestVO> lines = new ArrayList<SalesDeliveryPlanDetailRequestVO>();
        lines.add(planLine(shippedLine.getSalesDeliveryPlanDetailId(), first.getSalesOrderId(),
                shippedLine.getSalesOrderDetailId(), shippedLine.getPlanDt(), shippedLine.getPlannedQty()));
        lines.add(planLine(openLine.getSalesDeliveryPlanDetailId(), second.getSalesOrderId(),
                openLine.getSalesOrderDetailId(), openLine.getPlanDt().plusDays(1), openLine.getPlannedQty()));
        request.setDetails(lines);
        request.setDecimalColumns(DecimalColumnContract.forDocument("sales.deliveryPlan"));

        plans.update(TENANT, USER, plan.getSalesDeliveryPlanId(), request);

        assertThat(planLines(second.getSalesOrderId())).isEqualTo(1);
    }

    @Test
    void aSharedPlanStaysEditableAfterAnOrderWithAPastDeliveryWasDeleted() throws Exception {
        useMode("MANUAL");
        SalesOrderVO first = createOrder("10");
        SalesOrderVO second = createOrder("5");
        SalesDeliveryPlanVO plan = sharedManualPlan(first, second);
        SalesDeliveryVO delivery = deliver(first.getSalesOrderId(), planLineOfOrder(plan, first.getSalesOrderId()), "10");
        deliveries.deleteDelivery(TENANT, USER, delivery.getSalesDeliveryId());

        orders.deleteOrder(TENANT, USER, first.getSalesOrderId());

        // 삭제된 출하가 FK로 참조하는 줄은 이력 때문에 남지만, 계획 화면·수정에서는 보이지 않아야 한다.
        assertThat(activePlanHeaders()).isEqualTo(1);
        SalesDeliveryPlanVO current = plans.get(TENANT, USER, plan.getSalesDeliveryPlanId());
        assertThat(current.getDetails()).hasSize(1);
        SalesDeliveryPlanDetailVO openLine = current.getDetails().get(0);
        assertThat(openLine.getSalesOrderId()).isEqualTo(second.getSalesOrderId());

        SalesDeliveryPlanRequestVO request = new SalesDeliveryPlanRequestVO();
        List<SalesDeliveryPlanDetailRequestVO> lines = new ArrayList<SalesDeliveryPlanDetailRequestVO>();
        lines.add(planLine(openLine.getSalesDeliveryPlanDetailId(), second.getSalesOrderId(),
                openLine.getSalesOrderDetailId(), openLine.getPlanDt().plusDays(2), openLine.getPlannedQty()));
        request.setDetails(lines);
        request.setDecimalColumns(DecimalColumnContract.forDocument("sales.deliveryPlan"));
        plans.update(TENANT, USER, plan.getSalesDeliveryPlanId(), request);
        assertThat(planLines(second.getSalesOrderId())).isEqualTo(1);
    }
}
