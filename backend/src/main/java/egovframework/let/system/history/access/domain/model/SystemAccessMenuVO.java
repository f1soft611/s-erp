package egovframework.let.system.history.access.domain.model;

import java.io.Serializable;

import lombok.Getter;
import lombok.Setter;

/**
 * tb_menu 에서 URL 로 조회한 메뉴 식별 정보
 * @author S-ERP
 * @since 2026.11.30
 * @version 1.0
 */
@Getter
@Setter
public class SystemAccessMenuVO implements Serializable {

    private static final long serialVersionUID = 1L;

    private String menuCode;
    private String menuNm;
    private String menuUrl;
}
