package egovframework.let.co.master.workstandard.service.impl;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.util.ArrayList;
import java.util.List;

import egovframework.com.cmm.DecimalPolicy;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardRequestVO;

final class FormulaWeightCalculator {
    private FormulaWeightCalculator() {
    }

    static void calculate(List<WorkStandardRequestVO.FormulaRow> rows, DecimalPolicy policy) {
        int weightPlaces = policy.places("contentWeight");
        int percentPlaces = policy.places("contentPercent");
        List<BigInteger> weights = new ArrayList<BigInteger>();
        BigInteger total = BigInteger.ZERO;
        for (WorkStandardRequestVO.FormulaRow row : rows) {
            BigDecimal weight = row.getContentWeight();
            if (weight == null || weight.signum() < 0) {
                throw new IllegalArgumentException("배합비 중량을 입력해 주세요.");
            }
            weight = policy.input("contentWeight", weight, "배합비 중량");
            row.setContentWeight(weight);
            BigInteger scaled = weight.movePointRight(weightPlaces).toBigIntegerExact();
            weights.add(scaled);
            total = total.add(scaled);
        }
        if (total.signum() == 0) {
            throw new IllegalArgumentException("배합비 중량 합계는 0보다 커야 합니다.");
        }

        BigInteger target = BigInteger.valueOf(100).multiply(BigInteger.TEN.pow(percentPlaces));
        BigDecimal unit = BigDecimal.ONE.movePointLeft(percentPlaces);
        boolean roundUp = policy.amount("contentPercent", unit.divide(BigDecimal.TEN), "함량").signum() > 0;
        boolean roundHalf = policy.amount("contentPercent", unit.divide(BigDecimal.valueOf(2)), "함량").signum() > 0;
        List<BigInteger> numerators = new ArrayList<BigInteger>();
        List<BigInteger> rounded = new ArrayList<BigInteger>();
        BigInteger sum = BigInteger.ZERO;
        for (BigInteger weight : weights) {
            BigInteger numerator = weight.multiply(target);
            BigInteger[] division = numerator.divideAndRemainder(total);
            boolean increment = roundUp && division[1].signum() > 0
                    || roundHalf && division[1].multiply(BigInteger.valueOf(2)).compareTo(total) >= 0;
            BigInteger result = increment ? division[0].add(BigInteger.ONE) : division[0];
            numerators.add(numerator);
            rounded.add(result);
            sum = sum.add(result);
        }
        BigInteger delta = target.subtract(sum);
        while (delta.signum() != 0) {
            BigInteger step = BigInteger.valueOf(delta.signum());
            int best = -1;
            BigInteger bestError = null;
            for (int i = 0; i < rounded.size(); i++) {
                BigInteger candidate = rounded.get(i).add(step);
                if (candidate.signum() < 0 || candidate.compareTo(target) > 0) continue;
                BigInteger error = numerators.get(i).subtract(rounded.get(i).multiply(total));
                if (best < 0 || (step.signum() > 0 ? error.compareTo(bestError) > 0
                        : error.compareTo(bestError) < 0)) {
                    best = i;
                    bestError = error;
                }
            }
            if (best < 0) throw new IllegalStateException("배합비 함량을 계산할 수 없습니다.");
            rounded.set(best, rounded.get(best).add(step));
            delta = delta.subtract(step);
        }
        for (int i = 0; i < rows.size(); i++) {
            rows.get(i).setContentPercent(new BigDecimal(rounded.get(i), percentPlaces));
        }
    }
}
