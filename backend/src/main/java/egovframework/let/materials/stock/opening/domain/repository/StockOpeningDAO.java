package egovframework.let.materials.stock.opening.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.materials.stock.opening.domain.model.StockOpeningDetailVO;
import egovframework.let.materials.stock.opening.domain.model.StockOpeningImportResultRowVO;
import egovframework.let.materials.stock.opening.domain.model.StockOpeningStatusVO;
import egovframework.let.materials.stock.opening.domain.model.StockOpeningVO;

/**
 * 기초재고 등록/조회/수정/취소를 위한 테넌트 범위 MyBatis 데이터 접근 클래스.
 *
 * @author S-ERP
 * @since 2026.12.05
 * @version 1.0
 */
@Repository("stockOpeningDAO")
public class StockOpeningDAO extends EgovAbstractMapper {

    private static final String NS = "StockOpeningDAO.";

    /** 테넌트 범위에서 삭제되지 않은 품목인지 확인한다. */
    public boolean existsMaterial(Map<String, Object> params) throws Exception {
        Boolean exists = selectOne(NS + "existsMaterial", params);
        return Boolean.TRUE.equals(exists);
    }

    /** 테넌트 범위에서 사용 가능한 창고인지 확인한다. */
    public boolean existsWarehouse(Map<String, Object> params) throws Exception {
        Boolean exists = selectOne(NS + "existsWarehouse", params);
        return Boolean.TRUE.equals(exists);
    }

    /** 품목코드로 품목 정보를 찾는다(엑셀 검증). 없으면 null. */
    public StockOpeningImportResultRowVO selectMaterialByCode(Map<String, Object> params) throws Exception {
        return selectOne(NS + "selectMaterialByCode", params);
    }

    /** 창고코드로 사용 가능한 창고를 찾는다(엑셀 검증). 없으면 null. */
    public StockOpeningImportResultRowVO selectWarehouseByCode(Map<String, Object> params) throws Exception {
        return selectOne(NS + "selectWarehouseByCode", params);
    }

    /** 기초재고 헤더를 저장하고 생성된 ID를 반환한다. */
    public Long insertHeader(Map<String, Object> params) throws Exception {
        return selectOne(NS + "insertHeader", params);
    }

    /** 기초재고 상세를 저장하고 생성된 ID를 반환한다. */
    public Long insertDetail(Map<String, Object> params) throws Exception {
        return selectOne(NS + "insertDetail", params);
    }

    public StockOpeningVO selectHeader(Map<String, Object> params) throws Exception {
        return selectOne(NS + "selectHeader", params);
    }

    /** 정상 헤더를 잠그고 읽는다. 없거나 취소됐으면 null. */
    public StockOpeningVO selectHeaderForUpdate(Map<String, Object> params) throws Exception {
        return selectOne(NS + "selectHeaderForUpdate", params);
    }

    public List<StockOpeningDetailVO> selectDetails(Map<String, Object> params) throws Exception {
        return selectList(NS + "selectDetails", params);
    }

    public List<StockOpeningStatusVO> selectStatusList(Map<String, Object> params) throws Exception {
        return selectList(NS + "selectStatusList", params);
    }

    public int updateHeader(Map<String, Object> params) throws Exception {
        return update(NS + "updateHeader", params);
    }

    public int deleteDetail(Map<String, Object> params) throws Exception {
        return delete(NS + "deleteDetail", params);
    }

    /** 순번 유일 제약을 피하려고 남은 행의 순번을 큰 값만큼 밀어 둔다. 이후 행마다 최종 순번을 다시 매긴다. */
    public int shiftDetailLineNos(Map<String, Object> params) throws Exception {
        return update(NS + "shiftDetailLineNos", params);
    }

    public int updateDetail(Map<String, Object> params) throws Exception {
        return update(NS + "updateDetail", params);
    }

    public int cancelHeader(Map<String, Object> params) throws Exception {
        return update(NS + "cancelHeader", params);
    }
}
