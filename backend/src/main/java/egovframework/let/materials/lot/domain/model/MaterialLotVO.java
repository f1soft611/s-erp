package egovframework.let.materials.lot.domain.model;

import java.io.Serializable;
import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 품목 LOT 채번 결과(tb_material_lot 한 행).
 * @author S-ERP
 * @since 2026.12.02
 * @version 1.0
 */
@Schema(description = "품목 LOT 채번 결과(tb_material_lot 한 행)")
@Getter
@Setter
public class MaterialLotVO implements Serializable {

    private static final long serialVersionUID = 1L;

    /** LOT 내부 ID */
    @Schema(description = "LOT 내부 ID")
    private Long lotId;

    /** 품목 ID */
    @Schema(description = "품목 ID")
    private Long materialId;

    /** LOT 번호 */
    @Schema(description = "LOT 번호")
    private String lotNo;

    /** 제조일(미관리 품목 고정 LOT는 null) */
    @Schema(description = "제조일(미관리 품목 고정 LOT는 null)")
    private LocalDate manufactureDt;

    /** 소비기한(미관리 품목 고정 LOT는 null) */
    @Schema(description = "소비기한(미관리 품목 고정 LOT는 null)")
    private LocalDate expireDt;

    /** 최초 유효 입고일 */
    @Schema(description = "최초 유효 입고일")
    private LocalDate receiptDt;

    /** 이번 호출로 새로 만들었으면 true, 기존 고정 LOT를 돌려주면 false */
    @Schema(description = "이번 호출로 새로 만들었으면 true, 기존 고정 LOT를 돌려주면 false")
    private boolean created;
}
