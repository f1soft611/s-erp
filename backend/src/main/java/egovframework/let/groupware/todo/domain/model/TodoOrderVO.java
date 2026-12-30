package egovframework.let.groupware.todo.domain.model;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Schema(description = "할 일 순서 또는 기한 이동")
public class TodoOrderVO {
    @Schema(description = "새 순서의 할 일 ID")
    private List<Long> todoIds;
    @Schema(description = "기한을 옮길 할 일 ID")
    private Long todoId;
    @Schema(description = "기한 yyyy-MM-dd")
    private String dueDate;
}
