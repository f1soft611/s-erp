package egovframework.let.groupware.community.works.domain.model;

import java.util.LinkedHashMap;
import java.util.Map;

import lombok.Getter;
import lombok.Setter;

/** 엑셀 한 행. 값은 컬럼 이름별 화면 표시 글자다. */
@Getter
@Setter
public class WorksImportRowVO {
    private int rowNumber;
    private Map<String, String> values = new LinkedHashMap<>();
}
