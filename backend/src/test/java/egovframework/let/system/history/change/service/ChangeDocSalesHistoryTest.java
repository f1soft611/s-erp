package egovframework.let.system.history.change.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ChangeDocSalesHistoryTest {

    @Test
    void registersSalesDocumentsWithTheirReadMenus() {
        assertThat(ChangeDoc.SALES_QUOTATION.getReadMenuPath()).isEqualTo("/sales/quotation/quotation-status");
        assertThat(ChangeDoc.SALES_DELIVERY_PLAN.getReadMenuPath())
                .isEqualTo("/sales/delivery-plan/delivery-plan-status");
        assertThat(ChangeDoc.SALES_DELIVERY.getReadMenuPath()).isEqualTo("/sales/delivery/delivery-status");
        assertThat(ChangeDoc.SALES_STATEMENT.getReadMenuPath()).isEqualTo("/sales/delivery/statement-status");
        assertThat(ChangeDoc.SALES_DESTINATION.getReadMenuPath()).isEqualTo("/sales/master/destinations");
    }

    @Test
    void registersSalesLabelsAndModule() {
        assertThat(ChangeDoc.SALES_QUOTATION.getModuleCd()).isEqualTo("SALES");
        assertThat(ChangeDoc.SALES_QUOTATION.getLabel()).isEqualTo("견적");
        assertThat(ChangeDoc.SALES_DELIVERY_PLAN.getModuleCd()).isEqualTo("SALES");
        assertThat(ChangeDoc.SALES_DELIVERY_PLAN.getLabel()).isEqualTo("출하계획");
        assertThat(ChangeDoc.SALES_DELIVERY.getModuleCd()).isEqualTo("SALES");
        assertThat(ChangeDoc.SALES_DELIVERY.getLabel()).isEqualTo("출하등록");
        assertThat(ChangeDoc.SALES_STATEMENT.getModuleCd()).isEqualTo("SALES");
        assertThat(ChangeDoc.SALES_STATEMENT.getLabel()).isEqualTo("거래명세서");
        assertThat(ChangeDoc.SALES_DESTINATION.getModuleCd()).isEqualTo("SALES");
        assertThat(ChangeDoc.SALES_DESTINATION.getLabel()).isEqualTo("납품처");
    }
}
