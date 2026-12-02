package egovframework.let.co.master.customer.domain.model;

import java.io.Serializable;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Schema(description = "거래처 선택 도움창 행. 선택에 필요한 항목만 담는다")
@Getter
@Setter
public class CustomerPickerVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "거래처 ID")
    private Long customerId;

    @Schema(description = "거래처 코드", example = "000001")
    private String customerCode;

    @Schema(description = "거래처명")
    private String customerName;

    @Schema(description = "거래처 약칭")
    private String custNameAbbr;

    @Schema(description = "사업자등록번호")
    private String businessNo;

    @Schema(description = "대표자명")
    private String presidentName;

    @Schema(description = "분류1 ID")
    private Long businessKind1;

    @Schema(description = "분류1명")
    private String businessKind1Name;

    @Schema(description = "분류2 ID")
    private Long businessKind2;

    @Schema(description = "분류2명")
    private String businessKind2Name;
}
