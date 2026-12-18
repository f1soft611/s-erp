package egovframework.let.materials.calendar.domain.model;

import java.io.Serializable;

import lombok.Getter;
import lombok.Setter;

/** 상세 패널 머리글에 표시하는 발주 헤더 작성자. */
@Getter
@Setter
public class PurchaseCalendarAuthorVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private String createdBy;
    private String createdByName;
    private String createdByProfileImage;
    /** yyyy-MM-dd HH:mm */
    private String createdAt;
}
