package egovframework.let.co.master.workstandard.domain.model;

import lombok.Getter;
import lombok.Setter;

/** 공정절차 행과 배합비 행의 투입원료 연결 1건(tb_co_work_standard_process_input_dt). */
@Getter
@Setter
public class WorkStandardProcessInputVO {
    private Long processDetailId;
    private Long formulaDetailId;
    private Integer sortSeq;
}
