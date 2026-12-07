package egovframework.let.materials.stock.opening.service;

import java.util.List;

import egovframework.let.materials.stock.opening.domain.model.StockOpeningImportRowVO;
import egovframework.let.materials.stock.opening.domain.model.StockOpeningImportResultRowVO;
import egovframework.let.materials.stock.opening.domain.model.StockOpeningSaveRequestVO;
import egovframework.let.materials.stock.opening.domain.model.StockOpeningStatusSearchVO;
import egovframework.let.materials.stock.opening.domain.model.StockOpeningStatusVO;
import egovframework.let.materials.stock.opening.domain.model.StockOpeningVO;

/**
 * 기초재고 문서 서비스. 저장하면 상세 행마다 LOT를 발급하고 OPENING 수불 이력·현재고를 늘린다.
 * 수정·취소는 반대분개로 처리한다. 사양서 docs/spec/20261205/20261205_001_기초재고입력_상세사양서.md
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
public interface StockOpeningService {

    /** 기초재고현황 목록(상세 행 1건당 1행). 기준일 기간이 필요하다. */
    List<StockOpeningStatusVO> listStatus(Long tenantId, StockOpeningStatusSearchVO search) throws Exception;

    /** 기초재고 헤더와 상세를 조회한다. 취소된 문서도 조회한다. */
    StockOpeningVO getOpening(Long tenantId, Long stockOpeningId) throws Exception;

    /** 기초재고를 등록하고 재고에 반영한다. */
    StockOpeningVO createOpening(Long tenantId, String userId, StockOpeningSaveRequestVO payload) throws Exception;

    /** 기초재고를 수정한다. 품목·제조일은 바꿀 수 없다. 바뀐 행은 새로 기록한 뒤 기존 이력을 반대분개한다. */
    StockOpeningVO updateOpening(Long tenantId, String userId, Long stockOpeningId, StockOpeningSaveRequestVO payload)
            throws Exception;

    /** 기초재고를 취소한다. 모든 행의 유효 이력을 반대분개한다. */
    void cancelOpening(Long tenantId, String userId, Long stockOpeningId) throws Exception;

    /** 엑셀에서 읽은 행을 서버 규칙으로 검증한다(저장하지 않는다). 결과는 요청과 같은 순서다. */
    List<StockOpeningImportResultRowVO> validateImport(Long tenantId, List<StockOpeningImportRowVO> rows)
            throws Exception;
}
