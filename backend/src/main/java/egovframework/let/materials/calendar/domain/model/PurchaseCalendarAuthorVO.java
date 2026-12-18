package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/** 상세 패널 머리글에 표시하는 발주 헤더 작성자. */
@Schema(description = "발주 작성자 정보 모델")
@Getter
@Setter
public class PurchaseCalendarAuthorVO implements Serializable {
    private static final long serialVersionUID = 1L;

    @Schema(description = "작성자 사용자 ID")
    private String createdBy;

    @Schema(description = "작성자명")
    private String createdByName;

    @Schema(description = "작성자 프로필 이미지 URL")
    private String createdByProfileImage;

    @Schema(description = "작성 시간(yyyy-MM-dd HH:mm)")
    private String createdAt;
}
