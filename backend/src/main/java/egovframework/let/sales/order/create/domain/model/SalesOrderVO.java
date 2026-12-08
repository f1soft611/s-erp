package egovframework.let.sales.order.create.domain.model;

import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import egovframework.let.system.history.change.service.HistoryIgnore;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 저장된 수주 헤더 응답을 전달하는 VO 클래스.
 *
 * @author S-ERP
 * @since 2026.10.27
 * @version 1.0
 */
@Schema(description = "수주 정보 응답 모델")
@Getter
@Setter
public class SalesOrderVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "수주 ID", example = "300")
    private Long salesOrderId;

    @Schema(description = "테넌트 ID", example = "71")
    private Long tenantId;

    @Schema(description = "수주번호", example = "SO-20261027-0001")
    private String orderNo;

    @Schema(description = "수주일자", example = "2026-10-27")
    private LocalDate orderDt;

    @Schema(description = "거래처 ID", example = "10")
    private Long customerId;

    @Schema(description = "거래처 코드 (조회 응답)", example = "C-10")
    private String customerCode;

    @Schema(description = "거래처명 (조회 응답)", example = "에프원상사")
    private String customerName;

    @Schema(description = "납품처 ID")
    private Long salesDestinationId;
    private String destinationCode;
    private String destinationName;
    @Schema(description = "매출처 거래처 ID")
    private Long billingCustomerId;
    private String billingCustomerCode;
    private String billingCustomerName;

    @Schema(description = "견적번호")
    private String quotNo;

    @Schema(description = "납기일자")
    private LocalDate deliveryDt;

    @Schema(description = "납품장소")
    private String deliveryPlace;

    @Schema(description = "배송방법")
    private String deliveryMethod;

    @Schema(description = "접수방법 (공통코드 SALES_RECEIPT_METHOD 항목 코드, 기존 수주는 null일 수 있음)")
    private String receiptMethod;

    @Schema(description = "수주구분 (공통코드 SALES_ORDER_TYPE 항목 코드, 기존 수주는 null일 수 있음)")
    private String orderType;

    @Schema(description = "부가세구분 (공통코드 SALES_TAX_TYPE 항목 코드)", example = "TAXABLE")
    private String taxType;

    @Schema(description = "부가세 포함 여부(Y/N)", example = "N")
    private String vatIncludedAt;

    @Schema(description = "수주 상태", example = "수주등록")
    private String status;

    @Schema(description = "수주 총액", example = "220.00")
    private BigDecimal totalAmt;

    @Schema(description = "비고")
    private String remark;

    @Schema(description = "작성자 로그인 코드 (조회 응답)", example = "user01")
    private String createdBy;

    @Schema(description = "작성자명 (조회 응답)", example = "홍길동")
    private String createdByName;

    @Schema(description = "작성자 프로필 이미지 (조회 응답, tb_login_account.profile_image)", example = "data:image/png;base64,...")
    @HistoryIgnore
    private String createdByProfileImage;

    @Schema(description = "등록일시 (조회 응답, yyyy-MM-dd HH:mm)", example = "2026-10-27 13:38")
    private String createdAt;

    @Schema(description = "로그인 사용자가 작성자인지 여부 (조회 응답)", example = "true")
    @HistoryIgnore
    private Boolean writer;

    @Schema(description = "저장된 수주 상세 목록")
    private List<SalesOrderDetailVO> details;
}
