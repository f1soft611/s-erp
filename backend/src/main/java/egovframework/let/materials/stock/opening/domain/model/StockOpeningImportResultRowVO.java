package egovframework.let.materials.stock.opening.domain.model;

import java.io.Serializable;
import java.util.ArrayList;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 기초재고 엑셀 검증 결과 행
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Schema(description = "기초재고 엑셀 검증 결과 행")
@Getter
@Setter
public class StockOpeningImportResultRowVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "엑셀 행 번호", example = "2")
    private Integer sourceRowNumber;

    @Schema(description = "품목 ID", example = "101")
    private Long materialId;

    @Schema(description = "품목코드")
    private String materialCode;

    @Schema(description = "품목명")
    private String materialName;

    @Schema(description = "규격")
    private String materialSpec;

    @Schema(description = "단위")
    private String unit;

    @Schema(description = "품목의 LOT 관리 여부(Y/N)")
    private String lotManagementAt;

    @Schema(description = "창고 ID", example = "5")
    private Long warehouseId;

    @Schema(description = "창고코드")
    private String warehouseCode;

    @Schema(description = "창고 이름")
    private String warehouseName;

    @Schema(description = "정책 적용 후 Location 코드(미지정은 빈 문자열)")
    private String locationCode;

    @Schema(description = "행 오류 메시지 목록. 비어 있으면 통과")
    private List<String> errors = new ArrayList<String>();
}
