package egovframework.let.materials.lot.service.impl;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/**
 * 품목 LOT 번호 규칙(사양서 20261202_002 2절).
 * <ul>
 * <li>관리품목: 약어 + 년4 + 월1(1~9, A~C) + 일1(1~9, A~V) + 36진수 순번4(0001~ZZZZ)</li>
 * <li>미관리 품목: X + 품목코드</li>
 * </ul>
 */
final class MaterialLotNoRule {

    /** 36진수 4자리 최대값 ZZZZ. */
    static final long MAX_SEQUENCE = 36L * 36L * 36L * 36L - 1L;
    /** LOT 번호 최대 길이(tb_material_lot.lot_no). */
    static final int MAX_LOT_NO_LENGTH = 50;
    /** 관리품목 번호에서 약어 뒤에 붙는 길이(년4 + 월1 + 일1 + 순번4). */
    static final int MANAGED_SUFFIX_LENGTH = 10;
    static final String FIXED_PREFIX = "X";

    private static final String CODES = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    private static final DateTimeFormatter SCOPE_DATE = DateTimeFormatter.ofPattern("yyyyMMdd");

    private MaterialLotNoRule() {
    }

    /** 1~9월은 숫자, 10·11·12월은 A·B·C. */
    static char monthCode(int month) {
        if (month < 1 || month > 12) {
            throw new IllegalArgumentException("month out of range: " + month);
        }
        return CODES.charAt(month);
    }

    /** 1~9일은 숫자, 10~31일은 A~V. */
    static char dayCode(int day) {
        if (day < 1 || day > 31) {
            throw new IllegalArgumentException("day out of range: " + day);
        }
        return CODES.charAt(day);
    }

    /** 1 → 0001, 36 → 0010, 1679615 → ZZZZ. */
    static String sequenceCode(long sequence) {
        if (sequence < 1 || sequence > MAX_SEQUENCE) {
            throw new IllegalArgumentException("sequence out of range: " + sequence);
        }
        String code = Long.toString(sequence, 36).toUpperCase(Locale.ROOT);
        StringBuilder padded = new StringBuilder(4);
        for (int i = code.length(); i < 4; i++) {
            padded.append('0');
        }
        return padded.append(code).toString();
    }

    static String managedLotNo(String abbr, LocalDate receiptDt, long sequence) {
        return abbr + receiptDt.getYear() + monthCode(receiptDt.getMonthValue())
                + dayCode(receiptDt.getDayOfMonth()) + sequenceCode(sequence);
    }

    static String fixedLotNo(String materialCode) {
        return FIXED_PREFIX + materialCode;
    }

    /** 순번 발급 범위(tb_id_sequence.scope_key_2): 약어 + '-' + 입고일(yyyyMMdd). */
    static String sequenceScope(String abbr, LocalDate receiptDt) {
        return abbr + "-" + receiptDt.format(SCOPE_DATE);
    }

    /** 품목 소비기한 기준으로 제조일에서 계산한다. 계산할 수 없으면 null. */
    static LocalDate expireDate(LocalDate manufactureDt, String expiryStatus, Integer expiryCount) {
        if (manufactureDt == null || expiryCount == null || expiryCount <= 0 || expiryStatus == null) {
            return null;
        }
        String status = expiryStatus.trim().toUpperCase(Locale.ROOT);
        if ("DAY".equals(status)) {
            return manufactureDt.plusDays(expiryCount);
        }
        if ("MONTH".equals(status)) {
            return manufactureDt.plusMonths(expiryCount);
        }
        if ("YEAR".equals(status)) {
            return manufactureDt.plusYears(expiryCount);
        }
        return null;
    }
}
