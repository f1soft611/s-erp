package egovframework.let.pr.processdefect.domain.model;

import java.util.ArrayList;
import java.util.List;
import lombok.Data;

@Data
public class DefectItemChangesVO {
    private List<DefectItemVO> insertedRows = new ArrayList<>();
    private List<DefectItemVO> updatedRows = new ArrayList<>();
    private List<DefectItemVO> deletedRows = new ArrayList<>();
}
