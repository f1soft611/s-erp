package egovframework.let.co.master.customer.domain.model;

import java.io.Serializable;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Schema(description = "거래처 선택 도움창의 분류1 선택지")
@Getter
@Setter
public class CustomerPickerKind1VO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "분류1 ID")
    private Long id;

    @Schema(description = "분류1명")
    private String name;

    @Schema(description = "시스템 코드(HQ, BRANCH, PURCHASE, SALES, BOTH). 시스템 분류가 아니면 null")
    private String systemCode;
}
