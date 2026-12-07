package egovframework.let.pr.workplaceworker.domain.model;

import java.util.ArrayList;
import java.util.List;
import lombok.Data;

/** 한 작업장의 작업자 매핑 배치 변경. */
@Data
public class WorkplaceWorkerChangesVO {
    private List<WorkplaceWorkerAddVO> added = new ArrayList<>();
    private List<WorkplaceWorkerUpdateVO> updated = new ArrayList<>();
    private List<Long> deletedMapIds = new ArrayList<>();
}
