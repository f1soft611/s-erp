package egovframework.let.sales.calendar.domain.model;

import java.io.Serializable;

import lombok.Getter;
import lombok.Setter;

/** 상세 패널이 가리키는 원본 문서(출하계획/수주)의 작성자 표시 정보. */
@Getter
@Setter
public class SalesCalendarAuthorVO implements Serializable {
    private static final long serialVersionUID = 1L;
    private String createdBy;
    private String createdByName;
    private String createdByProfileImage;
    /** yyyy-MM-dd HH:mm */
    private String createdAt;
}
