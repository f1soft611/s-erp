package egovframework.let.co.master.material.domain.model;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Schema(description = "품목 이미지 메타데이터. 이미지 내용은 포함하지 않는다")
public class MaterialImageVO {
    @Schema(description = "이미지 ID")
    private Long imageId;
    @Schema(description = "품목 ID")
    private Long materialId;
    @Schema(description = "원본 파일명")
    private String fileName;
    @Schema(description = "이미지 형식 image/png, image/jpeg, image/webp")
    private String contentType;
    @Schema(description = "이미지 크기(바이트)")
    private Integer fileSize;
    @Schema(description = "표시 순서")
    private Integer sortSeq;
}
