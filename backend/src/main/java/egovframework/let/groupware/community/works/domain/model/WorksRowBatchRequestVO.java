package egovframework.let.groupware.community.works.domain.model;

import java.util.ArrayList;
import java.util.List;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorksRowBatchRequestVO {
    private List<WorksRowVO> created = new ArrayList<>();
    private List<WorksRowVO> updated = new ArrayList<>();
    private List<WorksRowVO> deleted = new ArrayList<>();
}
