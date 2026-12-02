package egovframework.let.co.master.material.service;

import java.util.List;
import egovframework.let.co.master.material.domain.model.MaterialPickerSearchCondition;
import egovframework.let.co.master.material.domain.model.MaterialPickerVO;

public interface MaterialPickerService {
    /** 품목 도움창 목록. 사용 중 품목만, 최대 1000건. 잘못된 조건은 IllegalArgumentException. */
    List<MaterialPickerVO> listPickerMaterials(Long tenantId, MaterialPickerSearchCondition condition) throws Exception;
}
