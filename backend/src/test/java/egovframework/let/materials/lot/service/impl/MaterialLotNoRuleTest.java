package egovframework.let.materials.lot.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;

import org.junit.jupiter.api.Test;

/** LOT 번호 규칙. 사양서 20261202_002 2절. */
class MaterialLotNoRuleTest {

    @Test
    void monthCodeUsesDigitsThenAToC() {
        assertThat(MaterialLotNoRule.monthCode(1)).isEqualTo('1');
        assertThat(MaterialLotNoRule.monthCode(9)).isEqualTo('9');
        assertThat(MaterialLotNoRule.monthCode(10)).isEqualTo('A');
        assertThat(MaterialLotNoRule.monthCode(11)).isEqualTo('B');
        assertThat(MaterialLotNoRule.monthCode(12)).isEqualTo('C');
    }

    @Test
    void dayCodeUsesDigitsThenAToV() {
        assertThat(MaterialLotNoRule.dayCode(1)).isEqualTo('1');
        assertThat(MaterialLotNoRule.dayCode(9)).isEqualTo('9');
        assertThat(MaterialLotNoRule.dayCode(10)).isEqualTo('A');
        assertThat(MaterialLotNoRule.dayCode(31)).isEqualTo('V');
    }

    @Test
    void sequenceCodeIsFourDigitBase36() {
        assertThat(MaterialLotNoRule.sequenceCode(1)).isEqualTo("0001");
        assertThat(MaterialLotNoRule.sequenceCode(35)).isEqualTo("000Z");
        assertThat(MaterialLotNoRule.sequenceCode(36)).isEqualTo("0010");
        assertThat(MaterialLotNoRule.sequenceCode(MaterialLotNoRule.MAX_SEQUENCE)).isEqualTo("ZZZZ");
        assertThat(MaterialLotNoRule.MAX_SEQUENCE).isEqualTo(1679615L);
    }

    @Test
    void sequenceOutsideRangeIsRejected() {
        assertThatThrownBy(() -> MaterialLotNoRule.sequenceCode(0)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> MaterialLotNoRule.sequenceCode(MaterialLotNoRule.MAX_SEQUENCE + 1))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void managedLotNoCombinesAbbrDateAndSequence() {
        assertThat(MaterialLotNoRule.managedLotNo("R", LocalDate.of(2026, 12, 2), 1)).isEqualTo("R2026C20001");
        assertThat(MaterialLotNoRule.managedLotNo("S", LocalDate.of(2027, 1, 31), 37)).isEqualTo("S20271V0011");
        assertThat(MaterialLotNoRule.managedLotNo("PK", LocalDate.of(2026, 10, 10), 1679615)).isEqualTo("PK2026AAZZZZ");
    }

    @Test
    void fixedLotNoIsXPlusMaterialCode() {
        assertThat(MaterialLotNoRule.fixedLotNo("000123")).isEqualTo("X000123");
    }

    @Test
    void sequenceScopeKeyIsAbbrAndDate() {
        assertThat(MaterialLotNoRule.sequenceScope("S", LocalDate.of(2026, 3, 5))).isEqualTo("S-20260305");
    }

    @Test
    void expireDateFollowsMaterialExpiryRule() {
        LocalDate made = LocalDate.of(2026, 1, 31);
        assertThat(MaterialLotNoRule.expireDate(made, "DAY", 10)).isEqualTo(LocalDate.of(2026, 2, 10));
        assertThat(MaterialLotNoRule.expireDate(made, "MONTH", 1)).isEqualTo(LocalDate.of(2026, 2, 28));
        assertThat(MaterialLotNoRule.expireDate(made, "YEAR", 2)).isEqualTo(LocalDate.of(2028, 1, 31));
        assertThat(MaterialLotNoRule.expireDate(made, "NONE", null)).isNull();
        assertThat(MaterialLotNoRule.expireDate(made, "DAY", 0)).isNull();
        assertThat(MaterialLotNoRule.expireDate(null, "DAY", 10)).isNull();
    }
}
