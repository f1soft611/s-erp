package egovframework.let.co.master.workstandard.domain.model;

import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkStandardDetailBatchVO<T extends WorkStandardDetailVO> {
    private Long tenantId;
    private Long workStandardId;
    private Long actorId;
    private List<T> rows;
}
