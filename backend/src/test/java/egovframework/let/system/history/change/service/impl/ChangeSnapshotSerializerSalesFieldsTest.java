package egovframework.let.system.history.change.service.impl;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import egovframework.let.sales.quotation.create.domain.model.SalesQuotationVO;
import egovframework.let.sales.shipment.delivery.domain.model.SalesDeliveryVO;
import egovframework.let.sales.shipment.deliveryplan.domain.model.SalesDeliveryPlanVO;

class ChangeSnapshotSerializerSalesFieldsTest {

    private final ChangeSnapshotSerializer serializer = new ChangeSnapshotSerializer();

    @Test
    void excludesProfileImagesFromSalesDocumentSnapshots() {
        SalesQuotationVO quotation = new SalesQuotationVO();
        quotation.setCreatedByProfileImage("quotation-image");
        SalesDeliveryPlanVO plan = new SalesDeliveryPlanVO();
        plan.setCreatedByProfileImage("plan-image");
        SalesDeliveryVO delivery = new SalesDeliveryVO();
        delivery.setCreatedByProfileImage("delivery-image");

        assertThat(serializer.toTree(quotation).has("createdByProfileImage")).isFalse();
        assertThat(serializer.toTree(plan).has("createdByProfileImage")).isFalse();
        assertThat(serializer.toTree(delivery).has("createdByProfileImage")).isFalse();
    }
}
