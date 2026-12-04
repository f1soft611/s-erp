package egovframework.let.co.master.workstandard.domain.model;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkStandardReferenceCondition {
    private Long tenantId;
    private Long referenceId;
    private String groupCode;
    private String itemCode;
    private Short revision;
}
