package egovframework.let.sales.shipment.deliveryplan.domain.model;

import java.io.Serializable;
import java.util.List;

import egovframework.let.system.history.change.service.HistoryIgnore;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class SalesDeliveryPlanVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private Long salesDeliveryPlanId;
    private Long tenantId;
    private String planNo;
    private String createdBy;
    private String createdByName;
    @HistoryIgnore
    private String createdByProfileImage;
    private String createdAt;
    private List<SalesDeliveryPlanDetailVO> details;
}
