package egovframework.let.groupware.community.workspace.domain.model;

import java.util.Map;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Schema(description = "협업공간 글 저장 요청 모델")
public class WorkspacePostSaveRequestVO {
    @Schema(description = "글 제목")
    private String title;
    @Schema(description = "서식 본문 HTML")
    private String body;
    @Schema(description = "칸반 컬럼 ID(컬럼 없는 방은 null)")
    private Long columnId;
    @Schema(description = "표 일괄 저장의 수정·삭제 행 글 번호")
    private Long postId;
    @Schema(description = "항목 값(키 f<항목ID>)")
    private Map<String, Object> values;
    @Schema(description = "조회 시점의 글 수정 시각(동시 수정 검사)")
    private String updatedAt;
}
