package egovframework.let.co.master.workstandard.domain.model;

import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkStandardProcessInputBatchVO {
    private Long tenantId;
    private Long actorId;
    private Long workStandardId;
    private List<WorkStandardProcessInputVO> rows;
}
