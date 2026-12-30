package egovframework.let.groupware.community.works.domain.model;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class WorksRowPageVO {
    private final List<WorksRowVO> items;
    private final int total;
    private final int page;
    private final int size;
}
