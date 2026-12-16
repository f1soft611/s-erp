package egovframework.let.pr.order.batch.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.pr.order.batch.domain.model.ProductionBatchMaterialVO;
import egovframework.let.pr.order.batch.domain.model.ProductionBatchVO;

/**
 * 생산지시 배치(공정계획) 생성·저장·조회를 위한 테넌트 범위 MyBatis 데이터 접근 클래스.
 *
 * @author S-ERP
 * @since 2026.12.10
 * @version 1.0
 */
@Repository("productionBatchDAO")
public class ProductionBatchDAO extends EgovAbstractMapper {

    private static final String NS = "ProductionBatchDAO.";

    public Long insertBatch(Map<String, Object> params) throws Exception {
        return selectOne(NS + "insertBatch", params);
    }

    public int insertLinks(Map<String, Object> params) throws Exception {
        return insert(NS + "insertLinks", params);
    }

    /** 선택한 포장계획 행 중 이미 배치에 연결된 배치 ID 목록(중복 제거). */
    public List<Long> selectBatchIdsLinkedToPackages(Map<String, Object> params) throws Exception {
        return selectList(NS + "selectBatchIdsLinkedToPackages", params);
    }

    public int deleteLinksByPackageIds(Map<String, Object> params) throws Exception {
        return delete(NS + "deleteLinksByPackageIds", params);
    }

    /** 후보 배치 ID 중 이제 연결이 하나도 남지 않은(고아) 배치 ID 목록. */
    public List<Long> selectOrphanBatchIds(Map<String, Object> params) throws Exception {
        return selectList(NS + "selectOrphanBatchIds", params);
    }

    public int cancelBatchesByIds(Map<String, Object> params) throws Exception {
        return update(NS + "cancelBatchesByIds", params);
    }

    public int deleteBatchMaterialsByBatchIds(Map<String, Object> params) throws Exception {
        return delete(NS + "deleteBatchMaterialsByBatchIds", params);
    }

    public int insertBatchMaterials(Map<String, Object> params) throws Exception {
        return insert(NS + "insertBatchMaterials", params);
    }

    public List<ProductionBatchVO> selectBatches(Map<String, Object> params) throws Exception {
        return selectList(NS + "selectBatches", params);
    }

    public ProductionBatchVO selectBatchById(Map<String, Object> params) throws Exception {
        return selectOne(NS + "selectBatchById", params);
    }

    public int updateBatchQty(Map<String, Object> params) throws Exception {
        return update(NS + "updateBatchQty", params);
    }

    /** 배합일자·계량일자만 갱신한다(수량·이력은 건드리지 않음). */
    public int updateBatchSchedule(Map<String, Object> params) throws Exception {
        return update(NS + "updateBatchSchedule", params);
    }

    public int cancelBatch(Map<String, Object> params) throws Exception {
        return update(NS + "cancelBatch", params);
    }

    public int deleteLinksByBatchId(Map<String, Object> params) throws Exception {
        return delete(NS + "deleteLinksByBatchId", params);
    }

    public List<ProductionBatchMaterialVO> selectBatchMaterials(Map<String, Object> params) throws Exception {
        return selectList(NS + "selectBatchMaterials", params);
    }

    /** 생산일자 기준 원자재 소요량 일괄 조회(소요량(BOM) 탭용). */
    public List<ProductionBatchMaterialVO> selectBatchMaterialsByProductionDt(Map<String, Object> params)
            throws Exception {
        return selectList(NS + "selectBatchMaterialsByProductionDt", params);
    }
}
