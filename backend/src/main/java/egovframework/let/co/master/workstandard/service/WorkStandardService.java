package egovframework.let.co.master.workstandard.service;

import java.util.List;

import egovframework.let.co.master.workstandard.domain.model.WorkStandardAggregateVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardFormulaVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardHeaderVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardProcessOptionVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardRequestVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardSearchCondition;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardSubMaterialVO;

public interface WorkStandardService {
    List<WorkStandardHeaderVO> listWorkStandards(Long tenantId, WorkStandardSearchCondition condition)
            throws Exception;

    WorkStandardAggregateVO getWorkStandard(Long tenantId, Long workStandardId) throws Exception;

    List<WorkStandardProcessOptionVO> listProcessOptions(Long tenantId) throws Exception;

    /** 원료의 최신 리비전 작업표준서 배합비(읽기 전용, 반제품 하위 행 표시용). 작업표준서가 없으면 빈 목록. */
    List<WorkStandardFormulaVO> getLatestFormula(Long tenantId, Long materialId) throws Exception;

    /** 품목(완제품/품규)의 최신 리비전 작업표준서 포장재(읽기 전용, 생산지시 포장재 소요량 계산용). 작업표준서가 없으면 빈 목록. */
    List<WorkStandardSubMaterialVO> getLatestSubMaterial(Long tenantId, Long materialId) throws Exception;

    WorkStandardAggregateVO createWorkStandard(Long tenantId, Long actorId, WorkStandardRequestVO request)
            throws Exception;

    WorkStandardAggregateVO updateWorkStandard(
            Long tenantId, Long actorId, Long workStandardId, WorkStandardRequestVO request) throws Exception;

    WorkStandardAggregateVO reviseWorkStandard(
            Long tenantId, Long actorId, Long baseWorkStandardId, WorkStandardRequestVO request) throws Exception;

    void deleteWorkStandard(Long tenantId, Long actorId, Long workStandardId) throws Exception;
}
