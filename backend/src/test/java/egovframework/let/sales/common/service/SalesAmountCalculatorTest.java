package egovframework.let.sales.common.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

import org.junit.jupiter.api.Test;

import egovframework.com.cmm.DecimalColumnContract;
import egovframework.com.cmm.DecimalPolicy;

class SalesAmountCalculatorTest {

    private static final DecimalPolicy POLICY = salesPolicy();

    private static DecimalPolicy salesPolicy() {
        Map<String, Object> rule = new HashMap<String, Object>();
        rule.put("places", 2);
        rule.put("rounding", "HALF_UP");
        Map<String, Object> module = new HashMap<String, Object>();
        module.put("number", rule);
        module.put("decimal", rule);
        module.put("currency", rule);
        try {
            return DecimalPolicy.forModule("SALES",
                    Collections.<String, Map<String, Object>>singletonMap("SALES", module),
                    DecimalColumnContract.forDocument("sales.order"));
        } catch (Exception exception) {
            throw new IllegalStateException(exception);
        }
    }

    private static BigDecimal d(String value) {
        return new BigDecimal(value);
    }

    @Test
    void 과세_미포함은_세액_10퍼센트를_더한다() {
        SalesAmountCalculator.Amounts a = SalesAmountCalculator.calculate(POLICY, d("100"), d("10"), "TAXABLE", false, null);
        assertThat(a.getSupplyAmt()).isEqualByComparingTo("1000.00");
        assertThat(a.getVatAmt()).isEqualByComparingTo("100.00");
        assertThat(a.getTotalAmt()).isEqualByComparingTo("1100.00");
    }

    @Test
    void 과세_포함은_총액을_공급가와_세액으로_나눈다() {
        SalesAmountCalculator.Amounts a = SalesAmountCalculator.calculate(POLICY, d("100"), d("10"), "TAXABLE", true, null);
        assertThat(a.getSupplyAmt()).isEqualByComparingTo("909.09");
        assertThat(a.getVatAmt()).isEqualByComparingTo("90.91");
        assertThat(a.getTotalAmt()).isEqualByComparingTo("1000.00");
    }

    @Test
    void 영세_면세는_세액이_0이다() {
        for (String taxType : new String[] {"ZERO_RATED", "EXEMPT"}) {
            SalesAmountCalculator.Amounts a = SalesAmountCalculator.calculate(POLICY, d("2"), d("500"), taxType, false, null);
            assertThat(a.getSupplyAmt()).isEqualByComparingTo("1000.00");
            assertThat(a.getVatAmt()).isEqualByComparingTo("0.00");
            assertThat(a.getTotalAmt()).isEqualByComparingTo("1000.00");
        }
    }

    @Test
    void 영세에_포함은_예외() {
        assertThatThrownBy(() -> SalesAmountCalculator.calculate(POLICY, d("1"), d("10"), "ZERO_RATED", true, null))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> SalesAmountCalculator.calculate(POLICY, d("1"), d("10"), "EXEMPT", true, null))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void 영세_면세에_세액_직접입력은_0만_허용() {
        assertThatThrownBy(() -> SalesAmountCalculator.calculate(POLICY, d("1"), d("10"), "EXEMPT", false, d("1")))
                .isInstanceOf(IllegalArgumentException.class);
        SalesAmountCalculator.Amounts a = SalesAmountCalculator.calculate(POLICY, d("1"), d("10"), "EXEMPT", false, d("0"));
        assertThat(a.getVatAmt()).isEqualByComparingTo("0.00");
    }

    @Test
    void 세액을_직접_수정하면_합계가_다시_계산된다() {
        SalesAmountCalculator.Amounts a = SalesAmountCalculator.calculate(POLICY, d("10"), d("1000"), "TAXABLE", false, d("900"));
        assertThat(a.getSupplyAmt()).isEqualByComparingTo("10000.00");
        assertThat(a.getVatAmt()).isEqualByComparingTo("900.00");
        assertThat(a.getTotalAmt()).isEqualByComparingTo("10900.00");
    }

    @Test
    void 알수없는_부가세구분과_음수는_예외() {
        assertThatThrownBy(() -> SalesAmountCalculator.calculate(POLICY, d("1"), d("1"), "X", false, null))
                .isInstanceOf(IllegalArgumentException.class).hasMessage("부가세구분이 올바르지 않습니다.");
        assertThatThrownBy(() -> SalesAmountCalculator.calculate(POLICY, d("1"), d("-1"), "TAXABLE", false, null))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> SalesAmountCalculator.calculate(POLICY, d("1"), d("1"), "TAXABLE", false, d("-1")))
                .isInstanceOf(IllegalArgumentException.class);
    }

    /** supplyAmount(2자리 HALF_UP)와 totalAmount(1자리 DOWN) 규칙이 다른 정책에서도 미포함 결과가 기존 계산식과 같아야 한다. */
    @Test
    void 컬럼규칙이_달라도_미포함_결과는_기존_계산식과_같다() {
        DecimalPolicy mixed = mixedPolicy();
        String[][] cases = {{"3", "1200.555"}, {"7", "0.335"}, {"1", "99.995"}, {"13", "33.3333"}};
        for (String[] c : cases) {
            BigDecimal raw = d(c[0]).multiply(d(c[1]));
            BigDecimal oldSupply = mixed.amount("supplyAmount", raw, "공급가액");
            BigDecimal oldVat = mixed.amount("vatAmount", oldSupply.multiply(new BigDecimal("0.10")), "부가세");
            BigDecimal oldTotal = mixed.amount("totalAmount", oldSupply.add(oldVat), "합계");
            SalesAmountCalculator.Amounts a = SalesAmountCalculator.calculate(mixed, d(c[0]), d(c[1]), "TAXABLE", false, null);
            assertThat(a.getSupplyAmt()).isEqualTo(oldSupply);
            assertThat(a.getVatAmt()).isEqualTo(oldVat);
            assertThat(a.getTotalAmt()).isEqualTo(oldTotal);
            for (String taxType : new String[] {"ZERO_RATED", "EXEMPT"}) {
                SalesAmountCalculator.Amounts z = SalesAmountCalculator.calculate(mixed, d(c[0]), d(c[1]), taxType, false, null);
                BigDecimal zeroVat = mixed.amount("vatAmount", BigDecimal.ZERO, "부가세");
                assertThat(z.getSupplyAmt()).isEqualTo(oldSupply);
                assertThat(z.getVatAmt()).isEqualTo(zeroVat);
                assertThat(z.getTotalAmt()).isEqualTo(mixed.amount("totalAmount", oldSupply.add(zeroVat), "합계"));
            }
        }
    }

    /** 납품 컬럼 키(supplyAmt/vatAmt/totalAmt)와 수주 컬럼 키의 규칙이 서로 다를 때, 납품 키를 지정하면 납품 규칙만 쓰여야 한다. */
    @Test
    void 납품_키를_지정하면_납품_컬럼규칙으로_기존_납품_계산식과_같다() {
        Map<String, Object> rule = new HashMap<String, Object>();
        rule.put("places", 2);
        rule.put("rounding", "HALF_UP");
        Map<String, Object> module = new HashMap<String, Object>();
        module.put("number", rule);
        module.put("decimal", rule);
        module.put("currency", rule);
        Map<String, Object> columns = new HashMap<String, Object>();
        columns.put("supplyAmt", column("currency", 2, "HALF_UP"));
        columns.put("vatAmt", column("currency", 1, "HALF_UP"));
        columns.put("totalAmt", column("currency", 1, "DOWN"));
        columns.put("supplyAmount", column("currency", 0, "UP"));
        columns.put("vatAmount", column("currency", 0, "UP"));
        columns.put("totalAmount", column("currency", 0, "UP"));
        DecimalPolicy mixed = DecimalPolicy.forModule("SALES",
                Collections.<String, Map<String, Object>>singletonMap("SALES", module), columns);
        String[][] cases = {{"3", "1200.555"}, {"7", "0.335"}, {"1", "99.995"}, {"13", "33.3333"}};
        for (String[] c : cases) {
            BigDecimal raw = d(c[0]).multiply(d(c[1]));
            BigDecimal oldSupply = mixed.amount("supplyAmt", raw, "공급가액");
            BigDecimal oldVat = mixed.amount("vatAmt", oldSupply.multiply(new BigDecimal("0.10")), "부가세");
            BigDecimal oldTotal = mixed.amount("totalAmt", oldSupply.add(oldVat), "라인 합계");
            SalesAmountCalculator.Amounts a = SalesAmountCalculator.calculate(mixed, d(c[0]), d(c[1]), "TAXABLE",
                    false, null, "supplyAmt", "vatAmt", "totalAmt");
            assertThat(a.getSupplyAmt()).isEqualTo(oldSupply);
            assertThat(a.getVatAmt()).isEqualTo(oldVat);
            assertThat(a.getTotalAmt()).isEqualTo(oldTotal);
        }
    }

    private static DecimalPolicy mixedPolicy() {
        Map<String, Object> rule = new HashMap<String, Object>();
        rule.put("places", 2);
        rule.put("rounding", "HALF_UP");
        Map<String, Object> module = new HashMap<String, Object>();
        module.put("number", rule);
        module.put("decimal", rule);
        module.put("currency", rule);
        Map<String, Object> columns = new HashMap<String, Object>();
        columns.put("supplyAmount", column("currency", 2, "HALF_UP"));
        columns.put("vatAmount", column("currency", 1, "HALF_UP"));
        columns.put("totalAmount", column("currency", 1, "DOWN"));
        return DecimalPolicy.forModule("SALES", Collections.<String, Map<String, Object>>singletonMap("SALES", module), columns);
    }

    private static Map<String, Object> column(String type, int places, String rounding) {
        Map<String, Object> column = new HashMap<String, Object>();
        column.put("type", type);
        column.put("places", places);
        column.put("rounding", rounding);
        return column;
    }
}
