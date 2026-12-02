package egovframework.let.system.history.change.domain.model;

import java.io.Serializable;
import java.time.LocalDate;
import java.util.Date;

import lombok.Getter;
import lombok.Setter;

/**
 * 업무 변경 이력 조회 조건. 통합 조회는 from/to 필수, 문서별 조회는 docType/docId 필수이며 기간은 쓰지 않는다.
 * fromAt/toBeforeAt/keywordLike/offset 은 서비스가 SQL 용으로 계산한다.
 * @author S-ERP
 * @since 2026.12.01
 * @version 1.0
 */
@Getter
@Setter
public class SystemChangeHistorySearchVO implements Serializable {

    private static final long serialVersionUID = 1L;

    /** 조회 대상 테넌트(필수). 로그인 사용자의 테넌트이며 null 이면 서비스가 거부한다. */
    private Long tenantId;
    private LocalDate from;
    private LocalDate to;
    private String moduleCd;
    private String docType;
    private Long docId;
    private String actionCd;
    private String keyword;
    private boolean unpaged;
    private boolean recentOnly;
    private int page = 1;
    private int size = 20;

    /** SQL: changed_at >= fromAt */
    private Date fromAt;
    /** SQL: changed_at < toBeforeAt (종료일 다음 날 0시) */
    private Date toBeforeAt;
    /** SQL: LIKE 와일드카드를 이스케이프한 검색어 */
    private String keywordLike;
    private int offset;
}
