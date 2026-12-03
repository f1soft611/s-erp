package egovframework.let.system.history.change.domain.model;

import java.io.Serializable;
import java.util.Date;

import com.fasterxml.jackson.annotation.JsonRawValue;

import lombok.Getter;
import lombok.Setter;

/**
 * 업무 변경 이력 조회 결과 한 행. 스냅샷은 DB 의 JSON 텍스트를 그대로 JSON 객체로 내려준다.
 * @author S-ERP
 * @since 2026.12.01
 * @version 1.0
 */
@Getter
@Setter
public class SystemChangeHistoryRowVO implements Serializable {

    private static final long serialVersionUID = 1L;

    private Long changeHistoryId;
    private String moduleCd;
    private String docType;
    /** 화면 표시명(ChangeDoc 라벨). 서비스가 채운다. 등록되지 않은 과거 종류는 docType 그대로. */
    private String docTypeNm;
    private Long docId;
    private String docNo;
    private String actionCd;
    private String changedBy;
    /** 변경자 이름. 계정을 찾지 못하면 null */
    private String changedByNm;
    /** 변경자 로그인 ID. 계정을 찾지 못하면 null */
    private String changedByLoginId;
    private Date changedAt;
    @JsonRawValue
    private String beforeSnapshot;
    @JsonRawValue
    private String afterSnapshot;
}
