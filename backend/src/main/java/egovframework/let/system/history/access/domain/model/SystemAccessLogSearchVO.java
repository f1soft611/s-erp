package egovframework.let.system.history.access.domain.model;

import java.io.Serializable;
import java.time.LocalDate;
import java.util.Date;

import lombok.Getter;
import lombok.Setter;

/**
 * 시스템 접속 이력 조회 조건. from/to/keyword/page/size 는 호출자가 채우고,
 * fromAt/toBeforeAt/keywordLike/offset 은 서비스가 SQL 용으로 계산한다.
 * @author S-ERP
 * @since 2026.11.30
 * @version 1.0
 */
@Getter
@Setter
public class SystemAccessLogSearchVO implements Serializable {

    private static final long serialVersionUID = 1L;

    /** 조회 대상 테넌트(필수). 로그인 사용자의 테넌트이며 null 이면 서비스가 거부한다. */
    private Long tenantId;
    /** 시작일(포함) */
    private LocalDate from;
    /** 종료일(그날 끝까지 포함) */
    private LocalDate to;
    private String eventCd;
    private String keyword;
    private int page = 1;
    private int size = 20;

    /** SQL: occurred_at >= fromAt */
    private Date fromAt;
    /** SQL: occurred_at < toBeforeAt (종료일 다음 날 0시) */
    private Date toBeforeAt;
    /** SQL: LIKE 와일드카드를 이스케이프한 검색어 */
    private String keywordLike;
    private int offset;
}
