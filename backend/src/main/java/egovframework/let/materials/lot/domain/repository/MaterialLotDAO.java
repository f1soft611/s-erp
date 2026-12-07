package egovframework.let.materials.lot.domain.repository;

import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.materials.lot.domain.model.MaterialLotSourceVO;
import egovframework.let.materials.lot.domain.model.MaterialLotVO;

/**
 * 품목 LOT 마스터(tb_material_lot) DAO.
 * @author S-ERP
 * @since 2026.12.02
 * @version 1.0
 */
@Repository("materialLotDAO")
public class MaterialLotDAO extends EgovAbstractMapper {

    private static final String NS = "MaterialLotDAO.";

    /** 품목 마스터와 품목계정 약어를 잠금 없이 조회한다. 없거나 삭제된 품목이면 null. */
    public MaterialLotSourceVO selectLotSource(Map<String, Object> params) throws Exception {
        return selectOne(NS + "selectLotSource", params);
    }

    /** 관리품목 LOT를 새로 만들고 lot_id를 돌려준다. */
    public Long insertLot(Map<String, Object> params) throws Exception {
        return selectOne(NS + "insertLot", params);
    }

    /** 미관리 품목 고정 LOT를 없을 때만 만든다. 이미 있으면 null. */
    public Long insertFixedLotIfAbsent(Map<String, Object> params) throws Exception {
        return selectOne(NS + "insertFixedLotIfAbsent", params);
    }

    public MaterialLotVO selectLotByNo(Map<String, Object> params) throws Exception {
        return selectOne(NS + "selectLotByNo", params);
    }

    /** 관리품목 LOT의 제조일·소비기한을 바꾼다. 미관리 품목의 고정 LOT는 0행. */
    public int updateManagedLotDates(Map<String, Object> params) throws Exception {
        return update(NS + "updateManagedLotDates", params);
    }

    /** 최초 입고일이 비어 있을 때만 채운다. 이미 있으면 0행(잠금 없음). */
    public int markFirstReceipt(Map<String, Object> params) throws Exception {
        return update(NS + "markFirstReceipt", params);
    }
}
