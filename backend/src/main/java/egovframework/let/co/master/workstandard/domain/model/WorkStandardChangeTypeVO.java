package egovframework.let.co.master.workstandard.domain.model;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkStandardChangeTypeVO {
    private Long tenantId;
    private Long workStandardId;
    private String changeTypeCode;
    private Long actorId;
}
