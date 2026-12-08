package egovframework.let.materials.lot.domain.model;

import java.io.Serializable;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * LOT 채번에 필요한 품목 정보(품목 마스터 + 품목계정 약어).
 * @author S-ERP
 * @since 2026.12.02
 * @version 1.0
 */
@Schema(description = "LOT 채번에 필요한 품목 정보(품목 마스터 + 품목계정 약어)")
@Getter
@Setter
public class MaterialLotSourceVO implements Serializable {

    private static final long serialVersionUID = 1L;

    /** 품목 ID */
    @Schema(description = "품목 ID")
    private Long materialId;

    /** 품목코드 */
    @Schema(description = "품목코드")
    private String materialCode;

    /** LOT 관리 여부(Y면 관리품목) */
    @Schema(description = "LOT 관리 여부(Y면 관리품목)")
    private String lotManagementAt;

    /** 품목계정(공통코드 ITEM_TYPE) 약어 item_nm_abbr */
    @Schema(description = "품목계정(공통코드 ITEM_TYPE) 약어 item_nm_abbr")
    private String itemAbbr;

    /** 소비기한 기준(NONE/DAY/MONTH/YEAR) */
    @Schema(description = "소비기한 기준(NONE/DAY/MONTH/YEAR)")
    private String expiryedStatus;

    /** 소비기한 계산 숫자 */
    @Schema(description = "소비기한 계산 숫자")
    private Integer expiryedCount;
}
