package egovframework.let.sales.order.status.service.impl;

import static egovframework.let.sales.order.status.service.impl.SalesFlowPostgresTestSupport.TENANT;
import static egovframework.let.sales.order.status.service.impl.SalesFlowPostgresTestSupport.USER;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import javax.sql.DataSource;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ContextConfiguration;
import org.springframework.test.context.junit.jupiter.SpringExtension;

import egovframework.com.cmm.DecimalColumnContract;
import egovframework.let.sales.order.create.domain.model.SalesOrderCreateRequestVO;
import egovframework.let.sales.order.create.domain.model.SalesOrderDetailCreateRequestVO;
import egovframework.let.sales.order.create.domain.model.SalesOrderVO;
import egovframework.let.sales.order.create.service.impl.SalesOrderServiceImpl;
import egovframework.let.sales.revenue.closing.domain.model.RevenueClosingCloseRequestVO;
import egovframework.let.sales.revenue.closing.service.impl.RevenueClosingServiceImpl;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryDetailRequestVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryRequestVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryVO;
import egovframework.let.sales.shipment.delivery.service.impl.SalesDeliveryServiceImpl;
import egovframework.let.sales.shipment.deliveryplan.domain.model.SalesDeliveryPlanDetailRequestVO;
import egovframework.let.sales.shipment.deliveryplan.domain.model.SalesDeliveryPlanDetailVO;
import egovframework.let.sales.shipment.deliveryplan.domain.model.SalesDeliveryPlanRequestVO;
import egovframework.let.sales.shipment.deliveryplan.domain.model.SalesDeliveryPlanVO;
import egovframework.let.sales.shipment.deliveryplan.service.impl.SalesDeliveryPlanServiceImpl;
import egovframework.let.sales.shipment.statement.service.impl.SalesStatementServiceImpl;

/**
 * 영업 흐름 통합 테스트 공통 고정 데이터와 헬퍼. 서브클래스는 @EnabledIfEnvironmentVariable을 직접 선언한다.
 * 수주 필수값(접수방법 EMAIL, 수주구분 NORMAL)과 부가세구분 공통코드는 resetFlowData가 테스트 테넌트에 직접 넣는다.
 * 테스트 DB에는 20261208_1100·1101·1103(컬럼) 적용이 필요하다.
 */
@ExtendWith(SpringExtension.class)
@ContextConfiguration(classes = SalesFlowPostgresTestSupport.Config.class)
abstract class SalesFlowFixture {
    static final long CUSTOMER = 7100001L;
    static final long BILLING = 7100002L;
    static final long DESTINATION = 7100003L;
    static final long[] MATERIALS = {7100010L, 7100011L, 7100012L};
    static final LocalDate DAY = LocalDate.of(2026, 12, 4);

    @Autowired protected DataSource dataSource;
    @Autowired protected SalesOrderServiceImpl orders;
    @Autowired protected SalesDeliveryPlanServiceImpl plans;
    @Autowired protected SalesDeliveryServiceImpl deliveries;
    @Autowired protected SalesStatementServiceImpl statements;
    @Autowired protected RevenueClosingServiceImpl closing;
    protected JdbcTemplate jdbc;

    @BeforeEach
    void resetFlowData() {
        jdbc = new JdbcTemplate(dataSource);
        String[] tables = {"tb_sales_statement_dt", "tb_sales_statement_hd", "tb_sales_delivery_dt",
            "tb_sales_delivery_hd", "tb_sales_delivery_plan_dt", "tb_sales_delivery_plan_hd", "tb_sales_order_dt",
            "tb_sales_order_hd", "tb_sales_destination", "tb_material_info", "tb_customer_info"};
        for (String table : tables) {
            jdbc.update("DELETE FROM " + table + " WHERE tenant_id = ?", TENANT);
        }
        jdbc.update("DELETE FROM tb_tenant WHERE tenant_id = ?", TENANT);
        jdbc.update("INSERT INTO tb_tenant(tenant_id, tenant_code, tenant_nm, admin_email, delivery_plan_mode, "
                + "over_delivery_policy) VALUES (?, 'flow7100', 'flow', 'flow7100@example.test', 'AUTO', 'BLOCK')", TENANT);
        seedSalesCommonCodes();
        jdbc.update("INSERT INTO tb_customer_info(customer_id, tenant_id, customer_code, customer_name, use_at) "
                + "VALUES (?, ?, 'FC1', 'flow customer', 'Y'), (?, ?, 'FC2', 'flow billing', 'Y')",
                CUSTOMER, TENANT, BILLING, TENANT);
        jdbc.update("INSERT INTO tb_sales_destination(sales_destination_id, tenant_id, customer_id, destination_code, "
                + "destination_name, created_by) VALUES (?, ?, ?, 'FD1', 'flow dest', 'flow')",
                DESTINATION, TENANT, CUSTOMER);
        for (int i = 0; i < MATERIALS.length; i++) {
            jdbc.update("INSERT INTO tb_material_info(material_id, tenant_id, material_code, material_name, "
                    + "material_type_code, unit) VALUES (?, ?, ?, ?, 'FG', 'EA')",
                    MATERIALS[i], TENANT, "FM" + i, "flow material " + i);
        }
    }

    /** 테넌트를 매번 새로 만들므로(삭제 시 공통코드도 함께 지워짐) 수주 검증에 필요한 공통코드 항목을 여기서 넣는다. */
    private void seedSalesCommonCodes() {
        String[][] groups = {{"SALES_RECEIPT_METHOD", "접수방법"}, {"SALES_ORDER_TYPE", "수주구분"},
            {"SALES_TAX_TYPE", "부가세구분"}};
        String[][] items = {{"SALES_RECEIPT_METHOD", "EMAIL", "이메일"}, {"SALES_ORDER_TYPE", "NORMAL", "일반"},
            {"SALES_TAX_TYPE", "TAXABLE", "과세"}, {"SALES_TAX_TYPE", "ZERO_RATED", "영세"},
            {"SALES_TAX_TYPE", "EXEMPT", "면세"}};
        for (String[] group : groups) {
            jdbc.update("INSERT INTO tb_common_code_group(tenant_id, group_code, group_nm, sort_order, use_at) "
                    + "VALUES (?, ?, ?, 0, 'Y')", TENANT, group[0], group[1]);
        }
        int order = 10;
        for (String[] item : items) {
            jdbc.update("INSERT INTO tb_common_code_item(tenant_id, group_id, item_code, item_nm, sort_order, use_at) "
                    + "SELECT ?, common_code_group_id, ?, ?, ?, 'Y' FROM tb_common_code_group "
                    + "WHERE tenant_id = ? AND group_code = ?", TENANT, item[1], item[2], order, TENANT, item[0]);
            order += 10;
        }
    }

    protected void useMode(String planMode) {
        jdbc.update("UPDATE tb_tenant SET delivery_plan_mode = ? WHERE tenant_id = ?", planMode, TENANT);
    }

    /** 라인 수량마다 한 줄씩(자재는 순서대로) 수주를 등록한다. AUTO면 자동 계획이 함께 생긴다. */
    protected SalesOrderVO createOrder(String... quantities) throws Exception {
        SalesOrderCreateRequestVO payload = new SalesOrderCreateRequestVO();
        payload.setOrderDt(DAY);
        payload.setCustomerId(CUSTOMER);
        payload.setSalesDestinationId(DESTINATION);
        payload.setBillingCustomerId(BILLING);
        payload.setReceiptMethod("EMAIL");
        payload.setOrderType("NORMAL");
        payload.setDeliveryDt(DAY.plusDays(7));
        List<SalesOrderDetailCreateRequestVO> details = new ArrayList<SalesOrderDetailCreateRequestVO>();
        for (int i = 0; i < quantities.length; i++) {
            SalesOrderDetailCreateRequestVO detail = new SalesOrderDetailCreateRequestVO();
            detail.setMaterialId(MATERIALS[i]);
            detail.setOrderQty(new BigDecimal(quantities[i]));
            detail.setUnitPrice(new BigDecimal("100"));
            detail.setVatAmt(BigDecimal.ZERO);
            details.add(detail);
        }
        payload.setDetails(details);
        payload.setDecimalColumns(DecimalColumnContract.forDocument("sales.order"));
        SalesOrderVO saved = orders.createOrder(TENANT, USER, payload);
        return orders.getOrder(TENANT, USER, saved.getSalesOrderId());
    }

    protected SalesDeliveryPlanVO planOf(long orderId) throws Exception {
        return plans.getByOrder(TENANT, USER, orderId);
    }

    /** MANUAL 테넌트용: 수주 한 라인에 계획 한 줄씩 등록한다. */
    protected SalesDeliveryPlanVO createManualPlan(SalesOrderVO order) throws Exception {
        SalesDeliveryPlanRequestVO request = new SalesDeliveryPlanRequestVO();
        List<SalesDeliveryPlanDetailRequestVO> lines = new ArrayList<SalesDeliveryPlanDetailRequestVO>();
        for (egovframework.let.sales.order.create.domain.model.SalesOrderDetailVO line : order.getDetails()) {
            lines.add(planLine(null, order.getSalesOrderId(), line.getSalesOrderDetailId(),
                    DAY.plusDays(3), line.getOrderQty()));
        }
        request.setDetails(lines);
        request.setDecimalColumns(DecimalColumnContract.forDocument("sales.deliveryPlan"));
        return plans.create(TENANT, USER, request);
    }

    protected static SalesDeliveryPlanDetailRequestVO planLine(Long planDetailId, long orderId, long orderDetailId,
            LocalDate planDt, BigDecimal qty) {
        SalesDeliveryPlanDetailRequestVO line = new SalesDeliveryPlanDetailRequestVO();
        line.setSalesDeliveryPlanDetailId(planDetailId);
        line.setSalesOrderId(orderId);
        line.setSalesOrderDetailId(orderDetailId);
        line.setPlanDt(planDt);
        line.setPlannedQty(qty);
        return line;
    }

    /** 첫 계획 상세 한 줄을 (firstQty, 나머지) 두 줄로 분할한다. 둘 다 미사용이어야 한다. */
    protected SalesDeliveryPlanVO splitFirstPlanLine(long orderId, String firstQty) throws Exception {
        SalesDeliveryPlanVO plan = planOf(orderId);
        SalesDeliveryPlanRequestVO request = new SalesDeliveryPlanRequestVO();
        List<SalesDeliveryPlanDetailRequestVO> lines = new ArrayList<SalesDeliveryPlanDetailRequestVO>();
        boolean first = true;
        for (SalesDeliveryPlanDetailVO detail : plan.getDetails()) {
            if (first) {
                BigDecimal head = new BigDecimal(firstQty);
                lines.add(planLine(detail.getSalesDeliveryPlanDetailId(), orderId, detail.getSalesOrderDetailId(),
                        detail.getPlanDt(), head));
                lines.add(planLine(null, orderId, detail.getSalesOrderDetailId(), detail.getPlanDt().plusDays(1),
                        detail.getPlannedQty().subtract(head)));
                first = false;
            } else {
                lines.add(planLine(detail.getSalesDeliveryPlanDetailId(), orderId, detail.getSalesOrderDetailId(),
                        detail.getPlanDt(), detail.getPlannedQty()));
            }
        }
        request.setDetails(lines);
        request.setDecimalColumns(DecimalColumnContract.forDocument("sales.deliveryPlan"));
        return plans.update(TENANT, USER, plan.getSalesDeliveryPlanId(), request);
    }

    /** 계획 상세 한 줄에 대한 수주출하를 qty만큼 등록한다. */
    protected SalesDeliveryVO deliver(long orderId, SalesDeliveryPlanDetailVO planLine, String qty) throws Exception {
        return deliveries.createDelivery(TENANT, USER, deliveryRequest(orderId, planLine, qty));
    }

    /** 기존 출하의 수량을 qty로 바꾼다(같은 계획 상세). */
    protected SalesDeliveryVO changeDelivery(long deliveryId, long orderId, SalesDeliveryPlanDetailVO planLine,
            String qty) throws Exception {
        return deliveries.updateDelivery(TENANT, USER, deliveryId, deliveryRequest(orderId, planLine, qty));
    }

    private SalesDeliveryRequestVO deliveryRequest(long orderId, SalesDeliveryPlanDetailVO planLine, String qty) {
        SalesDeliveryRequestVO request = new SalesDeliveryRequestVO();
        request.setDeliveryDt(DAY.plusDays(5));
        request.setDeliveryType("ORDER");
        request.setCustomerId(CUSTOMER);
        request.setSalesOrderId(orderId);
        request.setAllowStockPending(Boolean.TRUE);
        SalesDeliveryDetailRequestVO line = new SalesDeliveryDetailRequestVO();
        line.setMaterialId(planLine.getMaterialId());
        line.setSalesOrderId(orderId);
        line.setSalesOrderDetailId(planLine.getSalesOrderDetailId());
        line.setSalesDeliveryPlanDetailId(planLine.getSalesDeliveryPlanDetailId());
        line.setDeliveryQty(new BigDecimal(qty));
        line.setUnitPrice(new BigDecimal("100"));
        line.setVatAmt(BigDecimal.ZERO);
        request.setDetails(Arrays.asList(line));
        request.setDecimalColumns(DecimalColumnContract.forDocument("sales.delivery"));
        return request;
    }

    protected void issueStatement(long deliveryId) throws Exception {
        statements.create(TENANT, USER, deliveryId, DAY.plusDays(6).toString(), "flow");
    }

    protected void closeDetails(Long... deliveryDetailIds) throws Exception {
        RevenueClosingCloseRequestVO request = new RevenueClosingCloseRequestVO();
        request.setSalesDeliveryDetailIds(Arrays.asList(deliveryDetailIds));
        request.setStatementDt(DAY.plusDays(6).toString());
        closing.close(TENANT, USER, request);
    }

    protected List<String> lineStatuses(long orderId) {
        return jdbc.queryForList("SELECT line_status FROM tb_sales_order_dt WHERE sales_order_id = ? ORDER BY line_no",
                String.class, orderId);
    }

    protected String headerStatus(long orderId) {
        return jdbc.queryForObject("SELECT status FROM tb_sales_order_hd WHERE sales_order_id = ?", String.class, orderId);
    }

    protected static SalesDeliveryPlanDetailVO lineOf(SalesDeliveryPlanVO plan, long orderDetailId, int index) {
        int seen = 0;
        for (SalesDeliveryPlanDetailVO detail : plan.getDetails()) {
            if (detail.getSalesOrderDetailId().longValue() == orderDetailId) {
                if (seen++ == index) {
                    return detail;
                }
            }
        }
        throw new IllegalStateException("plan line not found: " + orderDetailId + "#" + index);
    }
}
