package egovframework.let.co.master.workstandard.domain.repository;

import java.util.List;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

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

@Repository("workStandardDAO")
public class WorkStandardDAOImpl extends EgovAbstractMapper implements WorkStandardDAO {
    @Override
    public List<WorkStandardHeaderVO> selectWorkStandardList(WorkStandardSearchCondition condition) {
        return selectList("WorkStandardDAO.selectWorkStandardList", condition);
    }

    @Override
    public WorkStandardHeaderVO selectWorkStandardHeaderById(WorkStandardKey key) {
        return selectOne("WorkStandardDAO.selectWorkStandardHeaderById", key);
    }

    @Override
    public WorkStandardHeaderVO selectWorkStandardHeaderByMaterialId(WorkStandardReferenceCondition condition) {
        return selectOne("WorkStandardDAO.selectWorkStandardHeaderByMaterialId", condition);
    }

    @Override
    public WorkStandardHeaderVO selectWorkStandardHeaderByMaterialRevision(WorkStandardReferenceCondition condition) {
        return selectOne("WorkStandardDAO.selectWorkStandardHeaderByMaterialRevision", condition);
    }

    @Override
    public WorkStandardHeaderVO selectWorkStandardHeaderForUpdate(WorkStandardKey key) {
        return selectOne("WorkStandardDAO.selectWorkStandardHeaderForUpdate", key);
    }

    @Override
    public List<WorkStandardProcessOptionVO> selectProcessOptions(Long tenantId) {
        return selectList("WorkStandardDAO.selectProcessOptions", tenantId);
    }

    @Override
    public Boolean selectActiveMaterial(WorkStandardReferenceCondition condition) {
        return selectOne("WorkStandardDAO.selectActiveMaterial", condition);
    }

    @Override
    public Boolean selectActiveUser(WorkStandardReferenceCondition condition) {
        return selectOne("WorkStandardDAO.selectActiveUser", condition);
    }

    @Override
    public String selectLoginCodeByUserId(WorkStandardReferenceCondition condition) {
        return selectOne("WorkStandardDAO.selectLoginCodeByUserId", condition);
    }

    @Override
    public Boolean selectActiveProcessMap(WorkStandardReferenceCondition condition) {
        return selectOne("WorkStandardDAO.selectActiveProcessMap", condition);
    }

    @Override
    public Boolean selectActiveCommonCode(WorkStandardReferenceCondition condition) {
        return selectOne("WorkStandardDAO.selectActiveCommonCode", condition);
    }

    @Override
    public List<String> selectActiveChangeTypeCodes(Long tenantId) {
        return selectList("WorkStandardDAO.selectActiveChangeTypeCodes", tenantId);
    }

    @Override
    public List<String> selectWorkStandardChangeTypeCodes(WorkStandardKey key) {
        return selectList("WorkStandardDAO.selectWorkStandardChangeTypeCodes", key);
    }

    @Override
    public List<WorkStandardProcessVO> selectProcessRows(WorkStandardKey key) {
        return selectList("WorkStandardDAO.selectProcessRows", key);
    }

    @Override
    public List<WorkStandardFormulaVO> selectFormulaRows(WorkStandardKey key) {
        return selectList("WorkStandardDAO.selectFormulaRows", key);
    }

    @Override
    public List<WorkStandardProcessInputVO> selectProcessInputs(WorkStandardKey key) {
        return selectList("WorkStandardDAO.selectProcessInputs", key);
    }

    @Override
    public List<WorkStandardSubMaterialVO> selectSubMaterialRows(WorkStandardKey key) {
        return selectList("WorkStandardDAO.selectSubMaterialRows", key);
    }

    @Override
    public List<WorkStandardSetProductVO> selectSetProductRows(WorkStandardKey key) {
        return selectList("WorkStandardDAO.selectSetProductRows", key);
    }

    @Override
    public Long insertWorkStandardHeader(WorkStandardHeaderVO header) {
        return selectOne("WorkStandardDAO.insertWorkStandardHeader", header);
    }

    @Override
    public int updateWorkStandardHeader(WorkStandardHeaderVO header) {
        return update("WorkStandardDAO.updateWorkStandardHeader", header);
    }

    @Override
    public int updatePreviousRevisionEndDate(WorkStandardHeaderVO header) {
        return update("WorkStandardDAO.updatePreviousRevisionEndDate", header);
    }

    @Override
    public int deleteWorkStandardHeader(WorkStandardKey key) {
        return delete("WorkStandardDAO.deleteWorkStandardHeader", key);
    }

    @Override
    public int deleteProcessInputs(WorkStandardKey key) {
        return delete("WorkStandardDAO.deleteProcessInputs", key);
    }

    @Override
    public int deleteProcessRows(WorkStandardKey key) {
        return delete("WorkStandardDAO.deleteProcessRows", key);
    }

    @Override
    public int deleteFormulaRows(WorkStandardKey key) {
        return delete("WorkStandardDAO.deleteFormulaRows", key);
    }

    @Override
    public int deleteSubMaterialRows(WorkStandardKey key) {
        return delete("WorkStandardDAO.deleteSubMaterialRows", key);
    }

    @Override
    public int deleteSetProductRows(WorkStandardKey key) {
        return delete("WorkStandardDAO.deleteSetProductRows", key);
    }

    @Override
    public int deleteWorkStandardChangeTypeRows(WorkStandardKey key) {
        return delete("WorkStandardDAO.deleteWorkStandardChangeTypeRows", key);
    }

    @Override
    public int shiftProcessSortSequences(WorkStandardDetailBatchVO<WorkStandardProcessVO> batch) {
        return hasRows(batch) ? update("WorkStandardDAO.shiftProcessSortSequences", batch) : 0;
    }

    @Override
    public int shiftFormulaSortSequences(WorkStandardDetailBatchVO<WorkStandardFormulaVO> batch) {
        return hasRows(batch) ? update("WorkStandardDAO.shiftFormulaSortSequences", batch) : 0;
    }

    @Override
    public int shiftSubMaterialSortSequences(WorkStandardDetailBatchVO<WorkStandardSubMaterialVO> batch) {
        return hasRows(batch) ? update("WorkStandardDAO.shiftSubMaterialSortSequences", batch) : 0;
    }

    @Override
    public int shiftSetProductSortSequences(WorkStandardDetailBatchVO<WorkStandardSetProductVO> batch) {
        return hasRows(batch) ? update("WorkStandardDAO.shiftSetProductSortSequences", batch) : 0;
    }

    @Override
    public int deleteProcessRowsExceptIds(WorkStandardDetailBatchVO<WorkStandardProcessVO> batch) {
        return delete("WorkStandardDAO.deleteProcessRowsExceptIds", batch);
    }

    @Override
    public int deleteFormulaRowsExceptIds(WorkStandardDetailBatchVO<WorkStandardFormulaVO> batch) {
        return delete("WorkStandardDAO.deleteFormulaRowsExceptIds", batch);
    }

    @Override
    public int deleteSubMaterialRowsExceptIds(WorkStandardDetailBatchVO<WorkStandardSubMaterialVO> batch) {
        return delete("WorkStandardDAO.deleteSubMaterialRowsExceptIds", batch);
    }

    @Override
    public int deleteSetProductRowsExceptIds(WorkStandardDetailBatchVO<WorkStandardSetProductVO> batch) {
        return delete("WorkStandardDAO.deleteSetProductRowsExceptIds", batch);
    }

    @Override
    public int insertProcessRows(WorkStandardDetailBatchVO<WorkStandardProcessVO> batch) {
        if (!hasRows(batch)) {
            return 0;
        }
        return insert("WorkStandardDAO.insertProcessRows", batch);
    }

    @Override
    public int insertProcessInputs(WorkStandardProcessInputBatchVO batch) {
        if (batch == null || batch.getRows() == null || batch.getRows().isEmpty()) {
            return 0;
        }
        return insert("WorkStandardDAO.insertProcessInputs", batch);
    }

    @Override
    public int insertFormulaRows(WorkStandardDetailBatchVO<WorkStandardFormulaVO> batch) {
        if (!hasRows(batch)) {
            return 0;
        }
        return insert("WorkStandardDAO.insertFormulaRows", batch);
    }

    @Override
    public int insertSubMaterialRows(WorkStandardDetailBatchVO<WorkStandardSubMaterialVO> batch) {
        if (!hasRows(batch)) {
            return 0;
        }
        return insert("WorkStandardDAO.insertSubMaterialRows", batch);
    }

    @Override
    public int insertSetProductRows(WorkStandardDetailBatchVO<WorkStandardSetProductVO> batch) {
        if (!hasRows(batch)) {
            return 0;
        }
        return insert("WorkStandardDAO.insertSetProductRows", batch);
    }

    @Override
    public int insertWorkStandardChangeTypeRows(List<WorkStandardChangeTypeVO> rows) {
        if (rows == null || rows.isEmpty()) {
            return 0;
        }
        return insert("WorkStandardDAO.insertWorkStandardChangeTypeRows", rows);
    }

    private boolean hasRows(WorkStandardDetailBatchVO<?> batch) {
        return batch != null && batch.getRows() != null && !batch.getRows().isEmpty();
    }
}
