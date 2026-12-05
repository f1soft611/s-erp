package egovframework.let.pr.processdefect.service;

import java.util.List;
import egovframework.let.pr.processdefect.domain.model.DefectItemChangesVO;
import egovframework.let.pr.processdefect.domain.model.DefectItemVO;
import egovframework.let.pr.processdefect.domain.model.DefectProcessVO;
import egovframework.let.pr.processdefect.domain.model.ProcessDefectLinkChangesVO;
import egovframework.let.pr.processdefect.domain.model.ProcessDefectLinkVO;
import egovframework.let.pr.processdefect.domain.model.UnitOptionVO;

public interface ProcessDefectService {
    List<DefectItemVO> listDefectItems(Long tenantId);
    List<DefectItemVO> saveDefectItems(Long tenantId, Long userId, DefectItemChangesVO changes);
    List<DefectProcessVO> listProcesses(Long tenantId);
    List<ProcessDefectLinkVO> listProcessDefectItems(Long tenantId, Long processId);
    List<ProcessDefectLinkVO> saveProcessDefectItems(Long tenantId, Long userId, Long processId, ProcessDefectLinkChangesVO changes);
    /** 불량항목 단위 콤보에 쓰는 ITEM_UNIT 공통코드 선택지. */
    List<UnitOptionVO> listUnits(Long tenantId);
}
