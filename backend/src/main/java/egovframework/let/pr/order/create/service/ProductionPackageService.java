package egovframework.let.pr.order.create.service;

import java.time.LocalDate;
import java.util.List;

import egovframework.let.co.master.workstandard.domain.model.WorkStandardHeaderVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageCreateRequestVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageCreateResultVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageMaterialVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageUpdateRequestVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageVO;
import egovframework.let.pr.order.create.domain.model.ProductionSalesOrderCandidateVO;

/**
 * 생산지시 포장계획 후보 조회와 저장(수주 참조/직접 선택) 서비스 인터페이스.
 *
 * @author S-ERP
 * @since 2026.12.10
 * @version 1.0
 */
public interface ProductionPackageService {

    /** 수주 상세(라인) 단위 후보. 생산지시 잔량이 있는 라인만 돌려준다. */
    List<ProductionSalesOrderCandidateVO> listSalesOrderCandidates(Long tenantId, LocalDate orderDtFrom,
            LocalDate orderDtTo, String keyword) throws Exception;

    /** 직접 선택 후보(최신 리비전 작업표준서가 있는 완제품/품규). */
    List<WorkStandardHeaderVO> listWorkStandardCandidates(Long tenantId, String keyword) throws Exception;

    /** 포장계획 목록(생산일자·품목통합검색 기준). */
    List<ProductionPackageVO> listPackages(Long tenantId, LocalDate productionDt, LocalDate productionDtFrom,
            LocalDate productionDtTo, String keyword) throws Exception;

    /** 포장계획 여러 행을 한 번에 등록한다(수주참조/직접선택 혼합 가능). */
    ProductionPackageCreateResultVO createPackages(Long tenantId, String userId,
            ProductionPackageCreateRequestVO payload) throws Exception;

    /** 포장계획 단건 수정(수량·납기일·비고만). */
    ProductionPackageVO updatePackage(Long tenantId, String userId, Long productionPackageId,
            ProductionPackageUpdateRequestVO payload) throws Exception;

    /** 포장계획 취소(use_at='N'). 연결된 배치가 있으면 409. */
    void cancelPackage(Long tenantId, String userId, Long productionPackageId) throws Exception;

    /** 포장계획의 포장재 소요량 조회(공정계획 생성 후 계산됨, 그 전까지는 빈 목록). */
    List<ProductionPackageMaterialVO> listPackageMaterials(Long tenantId, Long productionPackageId) throws Exception;
}
