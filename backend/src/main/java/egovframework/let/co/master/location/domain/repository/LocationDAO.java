package egovframework.let.co.master.location.domain.repository;

import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.co.master.location.domain.model.LocationDefaultVO;
import egovframework.let.co.master.location.domain.model.LocationMaterialVO;
import egovframework.let.co.master.location.domain.model.LocationPickerOptionVO;
import egovframework.let.co.master.location.domain.model.LocationVO;

/**
 * 창고 Location·품목 지정 DAO. Mapper: egovframework/mapper/let/co/master/location/Location_SQL_postgresql.xml
 * 사양서 docs/spec/20261204/20261204_014_창고Location_품목기본위치_상세사양서.md
 */
@Repository("locationDAO")
public class LocationDAO extends EgovAbstractMapper {

    /** 현재 테넌트의 창고인지(params: tenantId, warehouseId). */
    public boolean existsWarehouse(Map<String, Object> params) throws Exception {
        Boolean exists = selectOne("LocationDAO.existsWarehouse", params);
        return Boolean.TRUE.equals(exists);
    }

    /** 현재 테넌트의 품목인지(params: tenantId, materialId). */
    public boolean existsMaterial(Map<String, Object> params) throws Exception {
        Boolean exists = selectOne("LocationDAO.existsMaterial", params);
        return Boolean.TRUE.equals(exists);
    }

    public List<LocationVO> selectLocationList(Map<String, Object> params) throws Exception {
        return selectList("LocationDAO.selectLocationList", params);
    }

    /** Location 한 행(params: tenantId, locationId). */
    public LocationVO selectLocation(Map<String, Object> params) throws Exception {
        return selectOne("LocationDAO.selectLocation", params);
    }

    /** 수정·삭제·품목 지정 전에 Location 행을 잠근다(params: tenantId, locationId). */
    public LocationVO selectLocationForUpdate(Map<String, Object> params) throws Exception {
        return selectOne("LocationDAO.selectLocationForUpdate", params);
    }

    /** 창고+코드로 Location을 찾는다(params: tenantId, warehouseId, locationCode). */
    public LocationVO selectLocationByCode(Map<String, Object> params) throws Exception {
        return selectOne("LocationDAO.selectLocationByCode", params);
    }

    public Long insertLocation(Map<String, Object> params) throws Exception {
        return selectOne("LocationDAO.insertLocation", params);
    }

    /** 미지정 시스템 행을 만든다. 이미 있으면 아무것도 하지 않는다(params: tenantId, warehouseId, userId). */
    public int insertUnassigned(Map<String, Object> params) throws Exception {
        return insert("LocationDAO.insertUnassigned", params);
    }

    public int updateLocation(Map<String, Object> params) throws Exception {
        return update("LocationDAO.updateLocation", params);
    }

    /** 삭제 대신 미사용으로 전환한다(params: tenantId, locationId, userId). */
    public int disableLocation(Map<String, Object> params) throws Exception {
        return update("LocationDAO.disableLocation", params);
    }

    public int deleteLocation(Map<String, Object> params) throws Exception {
        return delete("LocationDAO.deleteLocation", params);
    }

    /** 품목 지정·재고·수불·월재고·입고 상세·가입고 상세 중 하나라도 참조하는지(params: tenantId, warehouseId, locationCode). */
    public boolean existsLocationReference(Map<String, Object> params) throws Exception {
        Boolean exists = selectOne("LocationDAO.existsLocationReference", params);
        return Boolean.TRUE.equals(exists);
    }

    /** Location의 지정 품목(params: tenantId, warehouseId, locationCode). */
    public List<LocationMaterialVO> selectLocationMaterials(Map<String, Object> params) throws Exception {
        return selectList("LocationDAO.selectLocationMaterials", params);
    }

    /** 품목 지정 한 행을 잠근다(params: tenantId, locationMaterialId). */
    public LocationMaterialVO selectLocationMaterialForUpdate(Map<String, Object> params) throws Exception {
        return selectOne("LocationDAO.selectLocationMaterialForUpdate", params);
    }

    public Long insertLocationMaterial(Map<String, Object> params) throws Exception {
        return selectOne("LocationDAO.insertLocationMaterial", params);
    }

    public int updateLocationMaterialDefault(Map<String, Object> params) throws Exception {
        return update("LocationDAO.updateLocationMaterialDefault", params);
    }

    /** 같은 품목+창고의 다른 기본 위치를 해제한다(params: tenantId, warehouseId, materialId, locationCode, userId). */
    public int clearOtherDefaults(Map<String, Object> params) throws Exception {
        return update("LocationDAO.clearOtherDefaults", params);
    }

    public int deleteLocationMaterial(Map<String, Object> params) throws Exception {
        return delete("LocationDAO.deleteLocationMaterial", params);
    }

    /** 품목들의 기본 위치(사용 중 Location만, params: tenantId, materialIds). */
    public List<LocationDefaultVO> selectDefaults(Map<String, Object> params) throws Exception {
        return selectList("LocationDAO.selectDefaults", params);
    }

    /** 품목+창고의 기본 위치 코드(사용 중 Location만). 없으면 null(params: tenantId, warehouseId, materialId). */
    public String selectDefaultLocationCode(Map<String, Object> params) throws Exception {
        return selectOne("LocationDAO.selectDefaultLocationCode", params);
    }

    /** 위치 선택 도움창 목록(params: tenantId, warehouseId, materialId, keyword). */
    public List<LocationPickerOptionVO> selectPickerOptions(Map<String, Object> params) throws Exception {
        return selectList("LocationDAO.selectPickerOptions", params);
    }

    /** 변경 이력의 변경자 표시용: 사용자 ID로 로그인 코드를 찾는다(params: tenantId, userId). */
    public String selectLoginCodeByUserId(Map<String, Object> params) throws Exception {
        return selectOne("LocationDAO.selectLoginCodeByUserId", params);
    }
}
