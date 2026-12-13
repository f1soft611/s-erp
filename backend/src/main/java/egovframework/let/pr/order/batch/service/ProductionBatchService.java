package egovframework.let.pr.order.batch.service;

import java.time.LocalDate;
import java.util.List;

import egovframework.let.pr.order.batch.domain.model.ProductionBatchGenerateRequestVO;
import egovframework.let.pr.order.batch.domain.model.ProductionBatchMaterialVO;
import egovframework.let.pr.order.batch.domain.model.ProductionBatchPreviewRequestVO;
import egovframework.let.pr.order.batch.domain.model.ProductionBatchPreviewResultVO;
import egovframework.let.pr.order.batch.domain.model.ProductionBatchUpdateRequestVO;
import egovframework.let.pr.order.batch.domain.model.ProductionBatchVO;
import egovframework.let.pr.order.batch.domain.model.ProductionMaterialSummaryVO;

/**
 * 생산지시 배치(공정계획) 생성·조회·수정·취소 서비스 인터페이스.
 *
 * @author S-ERP
 * @since 2026.12.10
 * @version 1.0
 */
public interface ProductionBatchService {

    List<ProductionBatchVO> listBatches(Long tenantId, LocalDate productionDt, LocalDate productionDtFrom,
            LocalDate productionDtTo, String keyword) throws Exception;

    /**
     * 품군별로 체크된 포장계획을 묶어 배치수만큼 배치(공정계획)를 생성한다.
     * 이미 배치에 연결된 포장계획이 섞여 있으면 기존 배치를 정리하고 다시 만든다(재생성).
     */
    List<ProductionBatchVO> generateBatches(Long tenantId, String userId, ProductionBatchGenerateRequestVO payload)
            throws Exception;

    /** 배치수량을 수정하고 그 배치의 원자재 계획만 다시 계산한다(기준은 생성 시점 스냅샷을 그대로 쓴다). */
    ProductionBatchVO updateBatchQty(Long tenantId, String userId, Long productionBatchId,
            ProductionBatchUpdateRequestVO payload) throws Exception;

    /** 배치를 취소한다(use_at=N). 링크·원자재 계획은 함께 제거한다. */
    void cancelBatch(Long tenantId, String userId, Long productionBatchId) throws Exception;

    List<ProductionBatchMaterialVO> listBatchMaterials(Long tenantId, Long productionBatchId) throws Exception;

    /** 소요량(BOM) 탭용 병합 조회(원자재+포장재, 생산일자 기준). */
    List<ProductionMaterialSummaryVO> listMaterialSummary(Long tenantId, LocalDate productionDt,
            LocalDate productionDtFrom, LocalDate productionDtTo) throws Exception;

    /**
     * 체크된 포장계획(저장 전 담긴 행 포함)만으로 배합계획·계량계획을 미리 계산한다. DB에는 아무것도 반영하지 않는다.
     */
    ProductionBatchPreviewResultVO previewBatches(Long tenantId, ProductionBatchPreviewRequestVO payload)
            throws Exception;
}
