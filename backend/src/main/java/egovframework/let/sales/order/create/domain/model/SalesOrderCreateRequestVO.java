package egovframework.let.sales.order.create.domain.model;

import java.io.Serializable;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 수주 등록 API 요청을 전달하는 VO 클래스.
 *
 * @author S-ERP
 * @since 2026.10.27
 * @version 1.0
 */
@Schema(description = "수주 등록 요청 모델")
@Getter
@Setter
public class SalesOrderCreateRequestVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "수주일자", required = true, example = "2026-10-27")
    private LocalDate orderDt;

    @Schema(description = "거래처 ID", required = true, example = "10")
    private Long customerId;

    @Schema(description = "납품처 ID", required = true)
    private Long salesDestinationId;

    @Schema(description = "매출처 거래처 ID", required = true)
    private Long billingCustomerId;

    @Schema(description = "견적번호", example = "QT-20261027-0001")
    private String quotNo;

    @Schema(description = "납기일자", example = "2026-11-10")
    private LocalDate deliveryDt;

    @Schema(description = "납품장소")
    private String deliveryPlace;

    @Schema(description = "배송방법")
    private String deliveryMethod;

    @Schema(description = "접수방법 (공통코드 SALES_RECEIPT_METHOD 항목 코드)", required = true, example = "EMAIL")
    private String receiptMethod;

    @Schema(description = "수주구분 (공통코드 SALES_ORDER_TYPE 항목 코드)", required = true, example = "NORMAL")
    private String orderType;

    @Schema(description = "부가세구분 (공통코드 SALES_TAX_TYPE 항목 코드, 없으면 TAXABLE)", example = "TAXABLE")
    private String taxType;

    @Schema(description = "부가세 포함 여부(Y/N, 없으면 N, 과세만 Y 가능)", example = "N")
    private String vatIncludedAt;

    @Schema(description = "비고")
    private String remark;

    @Schema(description = "수주 상세 품목 목록", required = true)
    private List<SalesOrderDetailCreateRequestVO> details;

    @Schema(description = "화면에서 사용한 소수점 정책 스냅샷")
    private Map<String, Object> decimalPolicy;

    @Schema(description = "화면에서 사용한 컬럼별 소수점 계약")
    private Map<String, Object> decimalColumns;
}
