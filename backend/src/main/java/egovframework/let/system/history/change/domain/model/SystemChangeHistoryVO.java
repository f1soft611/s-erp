package egovframework.let.system.history.change.domain.model;

import java.io.Serializable;

import lombok.Getter;
import lombok.Setter;

/**
 * 업무 변경 이력 기록(INSERT) 입력. 스냅샷은 직렬화된 JSON 문자열이다.
 * @author S-ERP
 * @since 2026.12.01
 * @version 1.0
 */
@Getter
@Setter
public class SystemChangeHistoryVO implements Serializable {

    private static final long serialVersionUID = 1L;

    private Long tenantId;
    private String moduleCd;
    private String docType;
    private Long docId;
    private String docNo;
    private String actionCd;
    private String beforeSnapshot;
    private String afterSnapshot;
    private String changedBy;
}
