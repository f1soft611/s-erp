package egovframework.let.pr.order.create.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.pr.order.create.domain.model.ProductionMaterialPreviewRefVO;
import egovframework.let.pr.order.create.domain.model.ProductionMaterialRefVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageMaterialVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageVO;
import egovframework.let.pr.order.create.domain.model.ProductionSalesOrderCandidateVO;

/**
 * 생산지시 포장계획 저장·조회를 위한 테넌트 범위 MyBatis 데이터 접근 클래스.
 *
 * @author S-ERP
 * @since 2026.12.10
 * @version 1.0
 */
@Repository("productionPackageDAO")
public class ProductionPackageDAO extends EgovAbstractMapper {

    private static final String NS = "ProductionPackageDAO.";

    public List<ProductionSalesOrderCandidateVO> selectSalesOrderCandidates(Map<String, Object> params)
            throws Exception {
        return selectList(NS + "selectSalesOrderCandidates", params);
    }

    /** 수주 상세(라인) 하나의 현재 잔량(저장 직후 경고 계산용). */
    public ProductionSalesOrderCandidateVO selectSalesOrderCandidateByDetailId(Map<String, Object> params)
            throws Exception {
        return selectOne(NS + "selectSalesOrderCandidateByDetailId", params);
    }

    public ProductionMaterialRefVO selectMaterialRef(Map<String, Object> params) throws Exception {
        return selectOne(NS + "selectMaterialRef", params);
    }

    /** 미리보기 계산용 품목·품군 정보 일괄 조회(단독품목은 자기 자신을 품군으로 내려준다). */
    public List<ProductionMaterialPreviewRefVO> selectMaterialPreviewRefs(Map<String, Object> params)
            throws Exception {
        return selectList(NS + "selectMaterialPreviewRefs", params);
    }

    public Long insertPackage(Map<String, Object> params) throws Exception {
        return selectOne(NS + "insertPackage", params);
    }

    public List<ProductionPackageVO> selectPackages(Map<String, Object> params) throws Exception {
        return selectList(NS + "selectPackages", params);
    }

    public ProductionPackageVO selectPackageById(Map<String, Object> params) throws Exception {
        return selectOne(NS + "selectPackageById", params);
    }

    public int updatePackage(Map<String, Object> params) throws Exception {
        return update(NS + "updatePackage", params);
    }

    public int cancelPackage(Map<String, Object> params) throws Exception {
        return update(NS + "cancelPackage", params);
    }

    /** 공정계획 생성 대상 포장계획 행들(id 목록). 순서는 보장하지 않는다. */
    public List<ProductionPackageVO> selectPackagesByIds(Map<String, Object> params) throws Exception {
        return selectList(NS + "selectPackagesByIds", params);
    }

    /** 특정 배치에 연결된(묶음) 포장계획 전체. 생산일자 일괄 변경 대상 조회용. */
    public List<ProductionPackageVO> selectPackagesByBatchId(Map<String, Object> params) throws Exception {
        return selectList(NS + "selectPackagesByBatchId", params);
    }

    /** 포장계획 여러 건의 생산일자(포장일자)를 한 번에 바꾼다(배치 일정 변경 시 묶음 반영용). */
    public int updatePackagesProductionDt(Map<String, Object> params) throws Exception {
        return update(NS + "updatePackagesProductionDt", params);
    }

    public boolean existsPackageMaterials(Map<String, Object> params) throws Exception {
        return Boolean.TRUE.equals(selectOne(NS + "existsPackageMaterials", params));
    }

    public int insertPackageMaterials(Map<String, Object> params) throws Exception {
        return insert(NS + "insertPackageMaterials", params);
    }

    public List<ProductionPackageMaterialVO> selectPackageMaterials(Map<String, Object> params) throws Exception {
        return selectList(NS + "selectPackageMaterials", params);
    }

    /** 생산일자 기준 포장재 소요량 일괄 조회(소요량(BOM) 탭용). */
    public List<ProductionPackageMaterialVO> selectPackageMaterialsByProductionDt(Map<String, Object> params)
            throws Exception {
        return selectList(NS + "selectPackageMaterialsByProductionDt", params);
    }
}
