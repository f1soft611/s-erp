package egovframework.let.co.master.material.domain.model;

import lombok.Getter;
import lombok.Setter;

/** 품목 변경 이력에 남기는 이미지 스냅샷. 이미지 내용은 담지 않는다. */
@Getter
@Setter
public class MaterialImageHistoryVO {
    /** 파일명을 ", "로 이은 문자열(순서대로). 없으면 빈 문자열 */
    private String imageNames = "";
    private Integer imageCount = 0;
}
