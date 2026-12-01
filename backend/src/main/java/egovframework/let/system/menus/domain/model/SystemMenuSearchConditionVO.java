package egovframework.let.system.menus.domain.model;

import java.io.Serializable;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/**
 * 메뉴 조회조건을 위한 VO 클래스
 * @author S-ERP
 * @since 2026.08.31
 * @version 1.0
 */
@Schema(description = "메뉴 검색 조건 모델")
@Getter
@Setter
public class SystemMenuSearchConditionVO implements Serializable {

    private static final long serialVersionUID = 1L;

    @Schema(description = "테넌트 ID")
    private Long tenantId;

    @Schema(description = "모듈 ID")
    private Long moduleId;

    @Schema(description = "권한(Role) ID")
    private Long roleId;

    @Schema(description = "사용 여부")
    private String useAt;

    @Schema(description = "플랫폼 전용 모듈·권한 코드 제외 여부(비플랫폼 사용자). 요청 파라미터가 아닌 인증 사용자로 결정")
    private boolean excludePlatformOnly;
}
