package egovframework.let.system.history.access.domain.model;

import java.io.Serializable;

import lombok.Getter;
import lombok.Setter;

/**
 * 메뉴 진입 기록 요청 본문. 메뉴 이름은 받지 않고 서버가 DB 에서 조회한다.
 * @author S-ERP
 * @since 2026.11.30
 * @version 1.0
 */
@Getter
@Setter
public class SystemAccessMenuOpenRequestVO implements Serializable {

    private static final long serialVersionUID = 1L;

    private String menuUrl;
}
