package egovframework.let.materials.order.create.service.impl;

import java.math.BigDecimal;
import java.math.RoundingMode;

import egovframework.com.cmm.DecimalPolicy;

/**
 * 발주 행의 공급가·세액·합계를 부가세구분·포함 여부에 따라 계산하는 클래스.
 * 금액·세액·합계의 자릿수와 반올림은 모듈 정책의 금액(currency) 규칙(DecimalPolicy)을 따른다.
 *
 * @author S-ERP
 * @since 2026.11.13
 * @version 1.0
 */
public final class PurchaseOrderAmountCalculator {

    public static final String TAXABLE = "TAXABLE";
    public static final String ZERO_RATED = "ZERO_RATED";
    public static final String EXEMPT = "EXEMPT";

    private static final int DIVIDE_SCALE = 10;
    private static final BigDecimal VAT_RATE = new BigDecimal("0.1");
    private static final BigDecimal VAT_DIVISOR = new BigDecimal("1.1");

    private PurchaseOrderAmountCalculator() {
    }

    /**
     * @param policy 구매자재 문서의 소수점 정책(금액 규칙)
     * @param qty 발주수량(0 이상)
     * @param unitPrice 발주단가(null이면 금액 0)
     * @param taxType TAXABLE, ZERO_RATED, EXEMPT
     * @param vatIncluded 부가세 포함 여부(과세만 true 가능)
     * @param vatOverride 직접 수정한 세액(null이면 계산, 영세·면세는 null 또는 0만 허용)
     */
    public static Amounts calculate(DecimalPolicy policy, BigDecimal qty, BigDecimal unitPrice, String taxType, boolean vatIncluded,
            BigDecimal vatOverride) {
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
        BigDecimal gross = policy.amount("totalAmt", unitPrice == null ? BigDecimal.ZERO : qty.multiply(unitPrice),
                "금액");

        BigDecimal supply;
        BigDecimal vat;
        if (!taxable) {
            supply = gross;
            vat = policy.amount("vatAmt", BigDecimal.ZERO, "세액");
        } else if (vatIncluded) {
            supply = policy.amount("supplyAmt", gross.divide(VAT_DIVISOR, DIVIDE_SCALE, RoundingMode.HALF_UP), "공급가");
            vat = gross.subtract(supply);
        } else {
            supply = gross;
            vat = policy.amount("vatAmt", supply.multiply(VAT_RATE), "세액");
        }
        if (taxable && vatOverride != null) {
            vat = policy.amount("vatAmt", vatOverride, "세액");
        }
        BigDecimal total = policy.amount("totalAmt",
                (taxable && vatIncluded && vatOverride == null) ? gross : supply.add(vat), "합계");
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
