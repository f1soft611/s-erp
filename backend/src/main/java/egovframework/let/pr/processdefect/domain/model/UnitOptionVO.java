package egovframework.let.pr.processdefect.domain.model;

import lombok.Data;

/** 불량항목 단위 콤보에 쓰는 ITEM_UNIT 공통코드 선택지. */
@Data
public class UnitOptionVO {
    private String itemCode;
    private String itemNm;
}
