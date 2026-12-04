package egovframework.let.co.master.workstandard.service;

import java.util.List;

import egovframework.let.co.master.workstandard.domain.model.WorkStandardAggregateVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardHeaderVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardProcessOptionVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardRequestVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardSearchCondition;

public interface WorkStandardService {
    List<WorkStandardHeaderVO> listWorkStandards(Long tenantId, WorkStandardSearchCondition condition)
            throws Exception;

    WorkStandardAggregateVO getWorkStandard(Long tenantId, Long workStandardId) throws Exception;

    List<WorkStandardProcessOptionVO> listProcessOptions(Long tenantId) throws Exception;

    WorkStandardAggregateVO createWorkStandard(Long tenantId, Long actorId, WorkStandardRequestVO request)
            throws Exception;

    WorkStandardAggregateVO updateWorkStandard(
            Long tenantId, Long actorId, Long workStandardId, WorkStandardRequestVO request) throws Exception;

    WorkStandardAggregateVO reviseWorkStandard(
            Long tenantId, Long actorId, Long baseWorkStandardId, WorkStandardRequestVO request) throws Exception;

    void deleteWorkStandard(Long tenantId, Long actorId, Long workStandardId) throws Exception;
}
