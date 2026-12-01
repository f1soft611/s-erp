package egovframework.let.system.history.access.domain.model;

import java.io.Serializable;
import java.time.LocalDate;
import java.util.Date;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 시스템 접속 이력 조회 조건. from/to/keyword/recentOnly 는 호출자가 채우고,
 * fromAt/toBeforeAt/keywordLike 는 서비스가 SQL 용으로 계산한다.
 * @author S-ERP
 * @since 2026.11.30
 * @version 1.0
 */
@Getter
@Setter
@Schema(description = "시스템 접속 이력 조회 조건")
public class SystemAccessLogSearchVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "조회 대상 테넌트. 로그인 사용자의 테넌트로 서버에서 지정한다.")
    private Long tenantId;
    @Schema(description = "조회 시작일(포함)")
    private LocalDate from;
    @Schema(description = "조회 종료일(그날 끝까지 포함)")
    private LocalDate to;
    @Schema(description = "접속 이벤트 구분")
    private String eventCd;
    @Schema(description = "로그인 코드 또는 사용자 이름 검색어")
    private String keyword;
    @Schema(description = "사용자별 최신 기록만 조회. 기본값 true")
    private boolean recentOnly = true;

    /** SQL: occurred_at >= fromAt */
    private Date fromAt;
    /** SQL: occurred_at < toBeforeAt (종료일 다음 날 0시) */
    private Date toBeforeAt;
    /** SQL: LIKE 와일드카드를 이스케이프한 검색어 */
    private String keywordLike;
}
