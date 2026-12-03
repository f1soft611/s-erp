package egovframework.let.co.master.workstandard.domain.model;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkStandardProcessOptionVO {
    private Long processMapId;
    private Long groupId;
    private String groupName;
    private Long processId;
    private String processName;
    private String description;
    private Boolean productionOutsource;
    private Boolean purchaseOutsource;
    private Boolean inspection;
    private Boolean packing;
    private Boolean stockManagement;
    private Boolean previousStockOut;
    private Boolean finalProcess;
    private Boolean plannedEquipment;
    private Boolean actualEquipmentRequired;
    private Boolean inactive;
}
