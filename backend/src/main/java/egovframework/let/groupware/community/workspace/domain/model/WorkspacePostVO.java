package egovframework.let.groupware.community.workspace.domain.model;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import com.fasterxml.jackson.annotation.JsonInclude;

import egovframework.let.system.history.change.service.HistoryIgnore;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class WorkspacePostVO {
    private Long postId;
    private Long roomId;
    private String title;
    /** 문서번호(WS-YYYYMMDD-NNNN). 구 데이터 적용 전에는 null */
    private String docNo;
    private String body;
    private Long columnId;
    /** 변경 이력 표시용 컬럼(상태) 이름. 저장 서비스가 채우며 조회 응답에서는 null */
    private String columnName;
    private String writerId;
    private String writerName;
    @HistoryIgnore
    private String writerProfileImage;
    private String createdAt;
    private String updatedAt;
    /** 커서 계산용 마이크로초 단위 작성 시각. 응답에는 내보내지 않는다. */
    @com.fasterxml.jackson.annotation.JsonIgnore
    private String createdAtCursor;
    /** 항목 값(키 f<항목ID>)과 사용자·부서 표시 이름. 이력에는 fieldValues 로 남긴다. */
    @HistoryIgnore
    private Map<String, Object> values = new LinkedHashMap<>();
    @HistoryIgnore
    private Map<String, String> labels = new LinkedHashMap<>();
    /** 이력용 "항목 이름: 값". 조회 응답에는 없다. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    private Map<String, Object> fieldValues;
    @com.fasterxml.jackson.annotation.JsonIgnore
    private String valuesJson;
    /** 마지막 저장자. 표 보기의 작성자 칸에 보인다. */
    @HistoryIgnore
    private String lastModifiedByName;
    @HistoryIgnore
    private List<WorkspaceAttachmentVO> attachments = new ArrayList<>();
    @HistoryIgnore
    private List<WorkspaceCommentVO> comments = new ArrayList<>();
}
