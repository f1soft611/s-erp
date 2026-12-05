package egovframework.let.co.master.customer.domain.model;

import java.io.Serializable;
import java.util.ArrayList;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Schema(description = "거래처담당자 변경 세트")
@Getter
@Setter
public class CustomerContactBatchChangeSetVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "추가 행")
    private List<CustomerContactChangeVO> insertedRows = new ArrayList<>();

    @Schema(description = "수정 행")
    private List<CustomerContactChangeVO> updatedRows = new ArrayList<>();

    @Schema(description = "삭제 행. 거래처담당자는 물리 삭제를 지원한다")
    private List<CustomerContactChangeVO> deletedRows = new ArrayList<>();

    public void setInsertedRows(List<CustomerContactChangeVO> insertedRows) {
        this.insertedRows = insertedRows == null ? new ArrayList<>() : insertedRows;
    }

    public void setUpdatedRows(List<CustomerContactChangeVO> updatedRows) {
        this.updatedRows = updatedRows == null ? new ArrayList<>() : updatedRows;
    }

    public void setDeletedRows(List<CustomerContactChangeVO> deletedRows) {
        this.deletedRows = deletedRows == null ? new ArrayList<>() : deletedRows;
    }
}
