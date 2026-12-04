package egovframework.let.co.master.location.service;

import java.util.List;

import egovframework.let.co.master.location.domain.model.LocationBatchSaveRequestVO;
import egovframework.let.co.master.location.domain.model.LocationBatchSaveResultVO;
import egovframework.let.co.master.location.domain.model.LocationDefaultsVO;
import egovframework.let.co.master.location.domain.model.LocationMaterialBatchSaveRequestVO;
import egovframework.let.co.master.location.domain.model.LocationMaterialBatchSaveResultVO;
import egovframework.let.co.master.location.domain.model.LocationMaterialVO;
import egovframework.let.co.master.location.domain.model.LocationPickerOptionVO;
import egovframework.let.co.master.location.domain.model.LocationVO;

/**
 * 창고 Location과 품목 기본 보관위치를 관리한다.
 * 사양서 docs/spec/20261204/20261204_003_창고Location_품목기본위치_상세사양서.md 3·4절
 */
public interface LocationService {

    /** 미지정 Location 코드(창고별 시스템 행). */
    String UNASSIGNED = "";

    /** 창고의 Location 목록. 미지정 행이 먼저 온다. */
    List<LocationVO> listLocations(Long tenantId, Long warehouseId, String keyword, String useAt) throws Exception;

    /** Location 등록·수정·삭제를 한 트랜잭션으로 처리한다. 참조가 있는 삭제 요청은 미사용으로 전환한다. */
    LocationBatchSaveResultVO saveBatch(Long tenantId, Long userId, LocationBatchSaveRequestVO request) throws Exception;

    /** Location의 지정 품목 목록. */
    List<LocationMaterialVO> listMaterials(Long tenantId, Long locationId) throws Exception;

    /** 품목 지정 등록·기본 여부 변경·해제를 한 트랜잭션으로 처리한다. */
    LocationMaterialBatchSaveResultVO saveMaterials(Long tenantId, Long userId, Long locationId,
            LocationMaterialBatchSaveRequestVO request) throws Exception;

    /** 품목들의 기본 위치와 WMS 사용 여부. WMS 미사용이면 기본 위치는 빈 목록이다. */
    LocationDefaultsVO listDefaults(Long tenantId, List<Long> materialIds) throws Exception;

    /** 위치 선택 도움창 목록(사용 중 Location만, 기본 → 지정 → 나머지). */
    List<LocationPickerOptionVO> listPickerOptions(Long tenantId, Long warehouseId, Long materialId, String keyword)
            throws Exception;

    /** 창고의 미지정 시스템 행을 만든다. 이미 있으면 아무것도 하지 않는다(창고 등록 트랜잭션 안에서 호출). */
    void createUnassigned(Long tenantId, Long warehouseId, Long userId) throws Exception;

    /** 창고+코드로 Location을 찾는다. 없으면 null. */
    LocationVO findLocation(Long tenantId, Long warehouseId, String locationCode) throws Exception;

    /** 품목+창고의 기본 위치 코드(사용 중 Location만). 없으면 미지정(""). */
    String findDefaultLocationCode(Long tenantId, Long warehouseId, Long materialId) throws Exception;

    /** WMS(창고 Location) 사용 여부. */
    boolean isWmsEnabled(Long tenantId) throws Exception;

    /**
     * 가입고·입고 행의 Location을 정한다(사양서 20261204_003 6.2). 위반하면 400(ResponseStatusException).
     * <ul>
     * <li>WMS 미사용: 요청과 관계없이 미지정('')</li>
     * <li>요청 없음(null): 기존 행이고 창고가 같으면 기존 값, 아니면 품목+창고 기본 위치(없으면 미지정)</li>
     * <li>요청 '': 미지정</li>
     * <li>요청 코드: 그 창고의 Location이어야 한다. 미사용 Location은 새로 고른 경우만 거부하고,
     * 창고·Location이 그대로인 기존 행(정정)은 허용한다.</li>
     * </ul>
     * @param existingWarehouseId 기존 행의 창고(신규 행은 null)
     * @param existingLocationCode 기존 행의 Location(신규 행은 null)
     */
    String resolveInboundLocation(Long tenantId, boolean wmsEnabled, Long warehouseId, Long materialId,
            String requested, Long existingWarehouseId, String existingLocationCode) throws Exception;
}
