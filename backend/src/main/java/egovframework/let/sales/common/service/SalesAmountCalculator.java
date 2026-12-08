package egovframework.let.sales.common.service;

import java.math.BigDecimal;
import java.math.RoundingMode;

import egovframework.com.cmm.DecimalPolicy;

/**
 * 영업(수주·납품) 행의 공급가·세액·합계를 부가세구분·포함 여부에 따라 계산하는 클래스.
 * 금액·세액·합계의 자릿수와 반올림은 영업 모듈 정책의 금액(currency) 컬럼 계약(DecimalPolicy)을 따른다.
 * 구매 모듈의 계산 규칙과 같되 모듈 분리를 위해 별도로 둔다.
 *
 * @author S-ERP
 * @since 2026.12.08
 * @version 1.0
 */
public final class SalesAmountCalculator {

    public static final String TAXABLE = "TAXABLE";
    public static final String ZERO_RATED = "ZERO_RATED";
    public static final String EXEMPT = "EXEMPT";

    private static final int DIVIDE_SCALE = 10;
    private static final BigDecimal VAT_RATE = new BigDecimal("0.1");
    private static final BigDecimal VAT_DIVISOR = new BigDecimal("1.1");

    private SalesAmountCalculator() {
    }

    /**
     * @param policy 영업 문서의 소수점 정책(금액 규칙, 컬럼 supplyAmount/vatAmount/totalAmount)
     * @param qty 수량(0 이상)
     * @param unitPrice 단가(null이면 금액 0)
     * @param taxType TAXABLE, ZERO_RATED, EXEMPT
     * @param vatIncluded 부가세 포함 여부(과세만 true 가능)
     * @param vatOverride 직접 수정한 세액(null이면 계산, 영세·면세는 null 또는 0만 허용)
     */
    public static Amounts calculate(DecimalPolicy policy, BigDecimal qty, BigDecimal unitPrice, String taxType,
            boolean vatIncluded, BigDecimal vatOverride) {
        return calculate(policy, qty, unitPrice, taxType, vatIncluded, vatOverride,
                "supplyAmount", "vatAmount", "totalAmount");
    }

    /**
     * 컬럼 계약 키가 다른 문서(예: 납품 supplyAmt/vatAmt/totalAmt)용 계산. 키 외의 규칙은 기본 계산과 같다.
     *
     * @param supplyField 공급가액 컬럼 키
     * @param vatField 세액 컬럼 키
     * @param totalField 합계 컬럼 키
     */
    public static Amounts calculate(DecimalPolicy policy, BigDecimal qty, BigDecimal unitPrice, String taxType,
            boolean vatIncluded, BigDecimal vatOverride, String supplyField, String vatField, String totalField) {
        if (!TAXABLE.equals(taxType) && !ZERO_RATED.equals(taxType) && !EXEMPT.equals(taxType)) {
            throw new IllegalArgumentException("부가세구분이 올바르지 않습니다.");
        }
        boolean taxable = TAXABLE.equals(taxType);
        if (vatIncluded && !taxable) {
            throw new IllegalArgumentException("영세·면세는 부가세 포함을 선택할 수 없습니다.");
        }
        if (qty == null || qty.signum() < 0 || (unitPrice != null && unitPrice.signum() < 0)) {
            throw new IllegalArgumentException("수량과 단가는 0 이상이어야 합니다.");
        }
        if (vatOverride != null && vatOverride.signum() < 0) {
            throw new IllegalArgumentException("세액은 0 이상이어야 합니다.");
        }
        if (!taxable && vatOverride != null && vatOverride.signum() != 0) {
            throw new IllegalArgumentException("영세·면세는 세액을 입력할 수 없습니다.");
        }
        BigDecimal raw = unitPrice == null ? BigDecimal.ZERO : qty.multiply(unitPrice);

        BigDecimal supply;
        BigDecimal vat;
        BigDecimal gross = null;
        if (taxable && vatIncluded) {
            // 포함: 총액(수량×단가)을 합계 규칙으로 맞춘 뒤 1.1로 나눠 공급가액 규칙으로 맞춘다.
            gross = policy.amount(totalField, raw, "금액");
            supply = policy.amount(supplyField, gross.divide(VAT_DIVISOR, DIVIDE_SCALE, RoundingMode.HALF_UP),
                    "공급가액");
            vat = gross.subtract(supply);
        } else {
            // 미포함·영세·면세: 기존 수주 계산과 같이 원값에 공급가액 규칙을 한 번만 적용한다.
            supply = policy.amount(supplyField, raw, "공급가액");
            vat = policy.amount(vatField, taxable ? supply.multiply(VAT_RATE) : BigDecimal.ZERO, "부가세");
        }
        if (taxable && vatOverride != null) {
            // 직접 입력한 세액은 기존 수주와 같이 자릿수를 넘으면 400으로 거절한다.
            vat = policy.input(vatField, vatOverride, "부가세");
        }
        BigDecimal total = policy.amount(totalField,
                (gross != null && vatOverride == null) ? gross : supply.add(vat), "라인 합계");
        return new Amounts(supply, vat, total);
    }

    /** 계산 결과(공급가, 세액, 합계). */
    public static final class Amounts {
        private final BigDecimal supplyAmt;
        private final BigDecimal vatAmt;
        private final BigDecimal totalAmt;

        Amounts(BigDecimal supplyAmt, BigDecimal vatAmt, BigDecimal totalAmt) {
            this.supplyAmt = supplyAmt;
            this.vatAmt = vatAmt;
            this.totalAmt = totalAmt;
        }

        public BigDecimal getSupplyAmt() {
            return supplyAmt;
        }

        public BigDecimal getVatAmt() {
            return vatAmt;
        }

        public BigDecimal getTotalAmt() {
            return totalAmt;
        }
    }
}
