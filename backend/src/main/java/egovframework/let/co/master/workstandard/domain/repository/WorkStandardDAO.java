package egovframework.let.co.master.workstandard.domain.repository;

import java.util.List;

import egovframework.let.co.master.workstandard.domain.model.WorkStandardDetailBatchVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardChangeTypeVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardFormulaVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardHeaderVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardKey;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardProcessInputBatchVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardProcessInputVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardProcessOptionVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardProcessVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardReferenceCondition;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardSearchCondition;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardSetProductVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardSubMaterialVO;

public interface WorkStandardDAO {
    List<WorkStandardHeaderVO> selectWorkStandardList(WorkStandardSearchCondition condition) throws Exception;

    WorkStandardHeaderVO selectWorkStandardHeaderById(WorkStandardKey key) throws Exception;

    WorkStandardHeaderVO selectWorkStandardHeaderByMaterialId(WorkStandardReferenceCondition condition)
            throws Exception;

    WorkStandardHeaderVO selectWorkStandardHeaderByMaterialRevision(WorkStandardReferenceCondition condition)
            throws Exception;

    WorkStandardHeaderVO selectWorkStandardHeaderForUpdate(WorkStandardKey key) throws Exception;

    List<WorkStandardProcessOptionVO> selectProcessOptions(Long tenantId) throws Exception;

    Boolean selectActiveMaterial(WorkStandardReferenceCondition condition) throws Exception;

    Boolean selectActiveUser(WorkStandardReferenceCondition condition) throws Exception;

    /** 사용자 ID(referenceId)의 로그인 코드. 이력·댓글 작성자 표기에 쓴다. */
    String selectLoginCodeByUserId(WorkStandardReferenceCondition condition) throws Exception;

    Boolean selectActiveProcessMap(WorkStandardReferenceCondition condition) throws Exception;

    Boolean selectActiveCommonCode(WorkStandardReferenceCondition condition) throws Exception;

    List<String> selectActiveChangeTypeCodes(Long tenantId) throws Exception;

    List<String> selectWorkStandardChangeTypeCodes(WorkStandardKey key) throws Exception;

    List<WorkStandardProcessVO> selectProcessRows(WorkStandardKey key) throws Exception;

    List<WorkStandardFormulaVO> selectFormulaRows(WorkStandardKey key) throws Exception;

    List<WorkStandardProcessInputVO> selectProcessInputs(WorkStandardKey key) throws Exception;

    List<WorkStandardSubMaterialVO> selectSubMaterialRows(WorkStandardKey key) throws Exception;

    List<WorkStandardSetProductVO> selectSetProductRows(WorkStandardKey key) throws Exception;

    Long insertWorkStandardHeader(WorkStandardHeaderVO header) throws Exception;

    int updateWorkStandardHeader(WorkStandardHeaderVO header) throws Exception;

    int updatePreviousRevisionEndDate(WorkStandardHeaderVO header) throws Exception;

    int deleteWorkStandardHeader(WorkStandardKey key) throws Exception;

    int deleteProcessInputs(WorkStandardKey key) throws Exception;

    int deleteProcessRows(WorkStandardKey key) throws Exception;

    int deleteFormulaRows(WorkStandardKey key) throws Exception;

    int deleteSubMaterialRows(WorkStandardKey key) throws Exception;

    int deleteSetProductRows(WorkStandardKey key) throws Exception;

    int deleteWorkStandardChangeTypeRows(WorkStandardKey key) throws Exception;

    int shiftProcessSortSequences(WorkStandardDetailBatchVO<WorkStandardProcessVO> batch) throws Exception;

    int shiftFormulaSortSequences(WorkStandardDetailBatchVO<WorkStandardFormulaVO> batch) throws Exception;

    int shiftSubMaterialSortSequences(WorkStandardDetailBatchVO<WorkStandardSubMaterialVO> batch) throws Exception;

    int shiftSetProductSortSequences(WorkStandardDetailBatchVO<WorkStandardSetProductVO> batch) throws Exception;

    int deleteProcessRowsExceptIds(WorkStandardDetailBatchVO<WorkStandardProcessVO> batch) throws Exception;

    int deleteFormulaRowsExceptIds(WorkStandardDetailBatchVO<WorkStandardFormulaVO> batch) throws Exception;

    int deleteSubMaterialRowsExceptIds(WorkStandardDetailBatchVO<WorkStandardSubMaterialVO> batch) throws Exception;

    int deleteSetProductRowsExceptIds(WorkStandardDetailBatchVO<WorkStandardSetProductVO> batch) throws Exception;

    int insertProcessRows(WorkStandardDetailBatchVO<WorkStandardProcessVO> batch) throws Exception;

    int insertProcessInputs(WorkStandardProcessInputBatchVO batch) throws Exception;

    int insertFormulaRows(WorkStandardDetailBatchVO<WorkStandardFormulaVO> batch) throws Exception;

    int insertSubMaterialRows(WorkStandardDetailBatchVO<WorkStandardSubMaterialVO> batch) throws Exception;

    int insertSetProductRows(WorkStandardDetailBatchVO<WorkStandardSetProductVO> batch) throws Exception;

    int insertWorkStandardChangeTypeRows(List<WorkStandardChangeTypeVO> rows) throws Exception;
}
