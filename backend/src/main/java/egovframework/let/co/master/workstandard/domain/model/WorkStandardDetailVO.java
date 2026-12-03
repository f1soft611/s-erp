package egovframework.let.co.master.workstandard.domain.model;

import java.time.LocalDateTime;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkStandardDetailVO {
    private Long tenantId;
    private Long workStandardId;
    private Integer sortSeq;
    private Long actorId;
    private LocalDateTime createdAt;
    private Long createdBy;
    private LocalDateTime updatedAt;
    private Long updatedBy;
}
