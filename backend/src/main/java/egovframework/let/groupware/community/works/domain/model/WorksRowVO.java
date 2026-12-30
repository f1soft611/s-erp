package egovframework.let.groupware.community.works.domain.model;

import java.util.LinkedHashMap;
import java.util.Map;

import com.fasterxml.jackson.annotation.JsonIgnore;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorksRowVO {
    private Long rowId;
    private String updatedAt;
    /** 기본 컬럼(작성자·작성일시). 저장 요청의 값은 쓰지 않는다. */
    private String createdByName;
    private String createdAt;
    private Map<String, Object> values = new LinkedHashMap<>();
    private Map<String, String> labels = new LinkedHashMap<>();
    @JsonIgnore
    private String valuesJson;
    /** 알림용. 행을 처음 등록한 사용자. 요청 본문에서는 받지 않는다. */
    @JsonIgnore
    private Long creatorUserId;
}
