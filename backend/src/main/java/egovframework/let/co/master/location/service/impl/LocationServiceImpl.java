package egovframework.let.co.master.location.service.impl;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.co.master.location.domain.model.LocationBatchSaveRequestVO;
import egovframework.let.co.master.location.domain.model.LocationBatchSaveResultVO;
import egovframework.let.co.master.location.domain.model.LocationDefaultVO;
import egovframework.let.co.master.location.domain.model.LocationDefaultsVO;
import egovframework.let.co.master.location.domain.model.LocationMaterialBatchSaveRequestVO;
import egovframework.let.co.master.location.domain.model.LocationMaterialBatchSaveResultVO;
import egovframework.let.co.master.location.domain.model.LocationMaterialSaveRowVO;
import egovframework.let.co.master.location.domain.model.LocationMaterialVO;
import egovframework.let.co.master.location.domain.model.LocationPickerOptionVO;
import egovframework.let.co.master.location.domain.model.LocationSaveRowVO;
import egovframework.let.co.master.location.domain.model.LocationVO;
import egovframework.let.co.master.location.domain.repository.LocationDAO;
import egovframework.let.co.master.location.service.LocationService;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.policies.service.SystemPolicyService;

/**
 * 창고 Location·품목 기본 보관위치 서비스 구현.
 * <ul>
 * <li>Location 코드는 재고·입고의 FK 대상이므로 생성 후 바꿀 수 없다.</li>
 * <li>미지정 시스템 행(코드 '')은 수정·삭제·품목 지정을 할 수 없다.</li>
 * <li>참조(품목 지정·재고·수불·월재고·가입고·입고)가 있는 Location의 삭제 요청은 미사용으로 전환한다.</li>
 * <li>품목+창고 기본 위치는 1개다. 새 기본 위치를 지정하면 다른 기본 위치를 해제한다.</li>
 * </ul>
 * 사양서 docs/spec/20261204/20261204_014_창고Location_품목기본위치_상세사양서.md 3·4·7절
 */
@Service("locationService")
public class LocationServiceImpl extends EgovAbstractServiceImpl implements LocationService {

    static final int CODE_MAX_LENGTH = 50;
    static final int NAME_MAX_LENGTH = 100;
    static final int REMARK_MAX_LENGTH = 500;
    static final int MAX_BATCH_ROWS = 500;
    static final int MAX_DEFAULT_MATERIALS = 1000;

    private final LocationDAO locationDAO;
    private final SystemPolicyService systemPolicyService;
    private final SystemChangeHistoryService changeHistory;

    public LocationServiceImpl(LocationDAO locationDAO, SystemPolicyService systemPolicyService,
            SystemChangeHistoryService changeHistory) {
        this.locationDAO = locationDAO;
        this.systemPolicyService = systemPolicyService;
        this.changeHistory = changeHistory;
    }

    @Override
    public List<LocationVO> listLocations(Long tenantId, Long warehouseId, String keyword, String useAt)
            throws Exception {
        requireTenant(tenantId);
        requireWarehouse(tenantId, warehouseId);
        Map<String, Object> params = params(tenantId);
        params.put("warehouseId", warehouseId);
        params.put("keyword", trimToNull(keyword));
        params.put("useAt", normalizeSearchFlag(useAt));
        return locationDAO.selectLocationList(params);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public LocationBatchSaveResultVO saveBatch(Long tenantId, Long userId, LocationBatchSaveRequestVO request)
            throws Exception {
        requireTenant(tenantId);
        if (request == null) {
            throw new IllegalArgumentException("저장 요청이 비어 있습니다.");
        }
        Long warehouseId = request.getWarehouseId();
        requireWarehouse(tenantId, warehouseId);
        List<LocationSaveRowVO> created = nonNull(request.getCreated());
        List<LocationSaveRowVO> updated = nonNull(request.getUpdated());
        List<Long> deleted = nonNull(request.getDeleted());
        if (created.size() + updated.size() + deleted.size() > MAX_BATCH_ROWS) {
            throw new IllegalArgumentException("한 번에 저장할 수 있는 Location은 " + MAX_BATCH_ROWS + "건까지입니다.");
        }
        // 등록 행은 쓰기 전에 모두 검증한다(필수·길이·요청 안 중복).
        List<String> createdCodes = new ArrayList<String>();
        for (LocationSaveRowVO row : created) {
            if (row == null) {
                throw new IllegalArgumentException("등록할 Location 정보가 올바르지 않습니다.");
            }
            String code = requireCode(row.getLocationCode());
            requireName(row.getLocationName());
            if (createdCodes.contains(code)) {
                throw new IllegalArgumentException("같은 Location 코드를 중복해서 등록할 수 없습니다: " + code);
            }
            createdCodes.add(code);
        }
        String historyUser = historyUser(tenantId, userId);
        LocationBatchSaveResultVO result = new LocationBatchSaveResultVO();

        // 삭제 → 수정 → 등록 순서로 처리한다. 참조가 있으면 삭제 대신 미사용으로 전환한다.
        Set<Long> seen = new HashSet<Long>();
        for (Long locationId : deleted) {
            if (locationId == null || !seen.add(locationId)) {
                throw new IllegalArgumentException("삭제할 Location 정보가 올바르지 않습니다. 다시 조회해 주세요.");
            }
            LocationVO before = lockOwnedLocation(tenantId, warehouseId, locationId);
            requireEditable(before);
            Map<String, Object> keyParams = locationKey(tenantId, before);
            Map<String, Object> idParams = params(tenantId);
            idParams.put("locationId", locationId);
            idParams.put("userId", userId);
            LocationVO beforeSnapshot = snapshot(tenantId, before);
            if (locationDAO.existsLocationReference(keyParams)) {
                locationDAO.disableLocation(idParams);
                LocationVO after = snapshot(tenantId, locationDAO.selectLocation(idParams));
                changeHistory.recordUpdate(ChangeDoc.WAREHOUSE_LOCATION, tenantId, historyUser, locationId,
                        docNo(before), beforeSnapshot, after);
                result.setDisabledCount(result.getDisabledCount() + 1);
            } else {
                try {
                    if (locationDAO.deleteLocation(idParams) != 1) {
                        throw conflict("다른 사용자가 먼저 Location을 변경했습니다. 다시 조회해 주세요.");
                    }
                } catch (DataIntegrityViolationException ex) {
                    throw conflict("사용 중인 Location이라 삭제할 수 없습니다. 다시 조회해 주세요.");
                }
                changeHistory.recordDelete(ChangeDoc.WAREHOUSE_LOCATION, tenantId, historyUser, locationId,
                        docNo(before), beforeSnapshot);
                result.setDeletedCount(result.getDeletedCount() + 1);
            }
        }

        for (LocationSaveRowVO row : updated) {
            if (row == null || row.getLocationId() == null || !seen.add(row.getLocationId())) {
                throw new IllegalArgumentException("수정할 Location 정보가 올바르지 않습니다. 다시 조회해 주세요.");
            }
            LocationVO before = lockOwnedLocation(tenantId, warehouseId, row.getLocationId());
            requireEditable(before);
            if (row.getLocationCode() != null && !before.getLocationCode().equals(row.getLocationCode().trim())) {
                throw new IllegalArgumentException("Location 코드는 변경할 수 없습니다.");
            }
            LocationVO beforeSnapshot = snapshot(tenantId, before);
            Map<String, Object> params = valueParams(tenantId, userId, row);
            params.put("locationId", row.getLocationId());
            if (locationDAO.updateLocation(params) != 1) {
                throw conflict("다른 사용자가 먼저 Location을 변경했습니다. 다시 조회해 주세요.");
            }
            Map<String, Object> idParams = params(tenantId);
            idParams.put("locationId", row.getLocationId());
            LocationVO after = snapshot(tenantId, locationDAO.selectLocation(idParams));
            changeHistory.recordUpdate(ChangeDoc.WAREHOUSE_LOCATION, tenantId, historyUser, row.getLocationId(),
                    docNo(before), beforeSnapshot, after);
            result.setUpdatedCount(result.getUpdatedCount() + 1);
        }

        for (int index = 0; index < created.size(); index++) {
            LocationSaveRowVO row = created.get(index);
            String code = createdCodes.get(index);
            if (findLocation(tenantId, warehouseId, code) != null) {
                throw conflict("이미 사용 중인 Location 코드입니다: " + code);
            }
            Map<String, Object> params = valueParams(tenantId, userId, row);
            params.put("warehouseId", warehouseId);
            params.put("locationCode", code);
            Long locationId;
            try {
                locationId = locationDAO.insertLocation(params);
            } catch (DuplicateKeyException ex) {
                throw conflict("이미 사용 중인 Location 코드입니다: " + code);
            }
            if (locationId == null) {
                throw new IllegalStateException("Location 등록 결과를 확인할 수 없습니다.");
            }
            Map<String, Object> idParams = params(tenantId);
            idParams.put("locationId", locationId);
            LocationVO after = snapshot(tenantId, locationDAO.selectLocation(idParams));
            changeHistory.recordCreate(ChangeDoc.WAREHOUSE_LOCATION, tenantId, historyUser, locationId,
                    docNo(after), after);
            result.setCreatedCount(result.getCreatedCount() + 1);
        }

        result.setItems(listLocations(tenantId, warehouseId, null, null));
        return result;
    }

    @Override
    public List<LocationMaterialVO> listMaterials(Long tenantId, Long locationId) throws Exception {
        requireTenant(tenantId);
        Map<String, Object> idParams = params(tenantId);
        idParams.put("locationId", locationId);
        LocationVO location = locationId == null ? null : locationDAO.selectLocation(idParams);
        if (location == null) {
            throw notFound();
        }
        return locationDAO.selectLocationMaterials(locationKey(tenantId, location));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public LocationMaterialBatchSaveResultVO saveMaterials(Long tenantId, Long userId, Long locationId,
            LocationMaterialBatchSaveRequestVO request) throws Exception {
        requireTenant(tenantId);
        if (request == null) {
            throw new IllegalArgumentException("저장 요청이 비어 있습니다.");
        }
        Map<String, Object> idParams = params(tenantId);
        idParams.put("locationId", locationId);
        LocationVO location = locationId == null ? null : locationDAO.selectLocationForUpdate(idParams);
        if (location == null) {
            throw notFound();
        }
        if (isSystem(location)) {
            throw new IllegalArgumentException("미지정 Location에는 품목을 지정할 수 없습니다.");
        }
        List<LocationMaterialSaveRowVO> created = nonNull(request.getCreated());
        List<LocationMaterialSaveRowVO> updated = nonNull(request.getUpdated());
        List<Long> deleted = nonNull(request.getDeleted());
        if (created.size() + updated.size() + deleted.size() > MAX_BATCH_ROWS) {
            throw new IllegalArgumentException("한 번에 저장할 수 있는 품목 지정은 " + MAX_BATCH_ROWS + "건까지입니다.");
        }
        boolean inUse = "Y".equals(location.getUseAt());
        Map<String, Object> key = locationKey(tenantId, location);
        LocationVO before = freshSnapshot(tenantId, location.getLocationId());

        Set<Long> seen = new HashSet<Long>();
        for (Long locationMaterialId : deleted) {
            if (locationMaterialId == null || !seen.add(locationMaterialId)) {
                throw invalidMaterialRow();
            }
            lockOwnedMaterial(key, locationMaterialId);
            Map<String, Object> params = params(tenantId);
            params.put("locationMaterialId", locationMaterialId);
            locationDAO.deleteLocationMaterial(params);
        }
        for (LocationMaterialSaveRowVO row : updated) {
            if (row == null || row.getLocationMaterialId() == null || !seen.add(row.getLocationMaterialId())) {
                throw invalidMaterialRow();
            }
            LocationMaterialVO current = lockOwnedMaterial(key, row.getLocationMaterialId());
            String defaultAt = normalizeFlag(row.getDefaultAt(), "N");
            if ("Y".equals(defaultAt)) {
                if (!inUse) {
                    throw new IllegalArgumentException("미사용 Location을 기본 위치로 지정할 수 없습니다.");
                }
                clearOtherDefaults(key, current.getMaterialId(), userId);
            }
            Map<String, Object> params = params(tenantId);
            params.put("locationMaterialId", row.getLocationMaterialId());
            params.put("defaultAt", defaultAt);
            params.put("userId", userId);
            updateDefault(params);
        }
        Set<Long> existingMaterialIds = new HashSet<Long>();
        for (LocationMaterialVO assigned : locationDAO.selectLocationMaterials(key)) {
            existingMaterialIds.add(assigned.getMaterialId());
        }
        for (LocationMaterialSaveRowVO row : created) {
            if (row == null || row.getMaterialId() == null) {
                throw new IllegalArgumentException("지정할 품목을 선택해 주세요.");
            }
            if (!inUse) {
                throw new IllegalArgumentException("미사용 Location에는 품목을 지정할 수 없습니다.");
            }
            Map<String, Object> materialParams = params(tenantId);
            materialParams.put("materialId", row.getMaterialId());
            if (!locationDAO.existsMaterial(materialParams)) {
                throw new IllegalArgumentException("품목을 찾을 수 없습니다.");
            }
            if (!existingMaterialIds.add(row.getMaterialId())) {
                throw conflict("이미 이 Location에 지정된 품목입니다.");
            }
            String defaultAt = normalizeFlag(row.getDefaultAt(), "N");
            if ("Y".equals(defaultAt)) {
                clearOtherDefaults(key, row.getMaterialId(), userId);
            }
            Map<String, Object> params = new HashMap<String, Object>(key);
            params.put("materialId", row.getMaterialId());
            params.put("defaultAt", defaultAt);
            params.put("userId", userId);
            try {
                locationDAO.insertLocationMaterial(params);
            } catch (DuplicateKeyException ex) {
                throw conflict("다른 사용자가 먼저 품목 지정을 변경했습니다. 다시 조회해 주세요.");
            }
        }

        LocationVO after = freshSnapshot(tenantId, location.getLocationId());
        changeHistory.recordUpdate(ChangeDoc.WAREHOUSE_LOCATION, tenantId, historyUser(tenantId, userId),
                location.getLocationId(), docNo(location), before, after);
        LocationMaterialBatchSaveResultVO result = new LocationMaterialBatchSaveResultVO();
        result.setItems(locationDAO.selectLocationMaterials(key));
        return result;
    }

    @Override
    public LocationDefaultsVO listDefaults(Long tenantId, List<Long> materialIds) throws Exception {
        requireTenant(tenantId);
        LocationDefaultsVO result = new LocationDefaultsVO();
        boolean wmsEnabled = systemPolicyService.isWarehouseLocationEnabled(tenantId);
        result.setWmsEnabled(wmsEnabled);
        Set<Long> ids = new LinkedHashSet<Long>();
        for (Long id : nonNull(materialIds)) {
            if (id != null && id > 0L) {
                ids.add(id);
            }
        }
        if (ids.size() > MAX_DEFAULT_MATERIALS) {
            throw new IllegalArgumentException("한 번에 조회할 수 있는 품목은 " + MAX_DEFAULT_MATERIALS + "건까지입니다.");
        }
        if (!wmsEnabled || ids.isEmpty()) {
            result.setDefaults(Collections.<LocationDefaultVO>emptyList());
            return result;
        }
        Map<String, Object> params = params(tenantId);
        params.put("materialIds", new ArrayList<Long>(ids));
        result.setDefaults(locationDAO.selectDefaults(params));
        return result;
    }

    @Override
    public List<LocationPickerOptionVO> listPickerOptions(Long tenantId, Long warehouseId, Long materialId,
            String keyword) throws Exception {
        requireTenant(tenantId);
        requireWarehouse(tenantId, warehouseId);
        Map<String, Object> params = params(tenantId);
        params.put("warehouseId", warehouseId);
        params.put("materialId", materialId);
        params.put("keyword", trimToNull(keyword));
        return locationDAO.selectPickerOptions(params);
    }

    @Override
    public void createUnassigned(Long tenantId, Long warehouseId, Long userId) throws Exception {
        requireTenant(tenantId);
        if (warehouseId == null) {
            throw new IllegalArgumentException("창고 ID가 필요합니다.");
        }
        Map<String, Object> params = params(tenantId);
        params.put("warehouseId", warehouseId);
        params.put("userId", userId);
        locationDAO.insertUnassigned(params);
    }

    @Override
    public LocationVO findLocation(Long tenantId, Long warehouseId, String locationCode) throws Exception {
        if (tenantId == null || warehouseId == null || locationCode == null) {
            return null;
        }
        Map<String, Object> params = params(tenantId);
        params.put("warehouseId", warehouseId);
        params.put("locationCode", locationCode);
        return locationDAO.selectLocationByCode(params);
    }

    @Override
    public String findDefaultLocationCode(Long tenantId, Long warehouseId, Long materialId) throws Exception {
        if (tenantId == null || warehouseId == null || materialId == null) {
            return UNASSIGNED;
        }
        Map<String, Object> params = params(tenantId);
        params.put("warehouseId", warehouseId);
        params.put("materialId", materialId);
        String code = locationDAO.selectDefaultLocationCode(params);
        return code == null ? UNASSIGNED : code;
    }

    @Override
    public boolean isWmsEnabled(Long tenantId) throws Exception {
        return tenantId != null && systemPolicyService.isWarehouseLocationEnabled(tenantId);
    }

    @Override
    public String resolveInboundLocation(Long tenantId, boolean wmsEnabled, Long warehouseId, Long materialId,
            String requested, Long existingWarehouseId, String existingLocationCode) throws Exception {
        if (!wmsEnabled) {
            return UNASSIGNED;
        }
        boolean sameWarehouse = existingWarehouseId != null && existingWarehouseId.equals(warehouseId);
        String existingCode = existingLocationCode == null ? UNASSIGNED : existingLocationCode;
        String code;
        if (requested == null) {
            code = sameWarehouse ? existingCode : findDefaultLocationCode(tenantId, warehouseId, materialId);
        } else {
            code = requested.trim();
        }
        if (code.isEmpty()) {
            return UNASSIGNED;
        }
        LocationVO location = findLocation(tenantId, warehouseId, code);
        if (location == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "선택한 창고의 Location이 아닙니다: " + code);
        }
        boolean unchanged = sameWarehouse && code.equals(existingCode);
        if (!"Y".equals(location.getUseAt()) && !unchanged) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "미사용 Location에는 입고할 수 없습니다: " + code);
        }
        return code;
    }

    private LocationVO lockOwnedLocation(Long tenantId, Long warehouseId, Long locationId) throws Exception {
        Map<String, Object> params = params(tenantId);
        params.put("locationId", locationId);
        LocationVO location = locationDAO.selectLocationForUpdate(params);
        if (location == null || !warehouseId.equals(location.getWarehouseId())) {
            throw new IllegalArgumentException("Location 정보가 올바르지 않습니다. 다시 조회해 주세요.");
        }
        return location;
    }

    private LocationMaterialVO lockOwnedMaterial(Map<String, Object> key, Long locationMaterialId) throws Exception {
        Map<String, Object> params = new HashMap<String, Object>(key);
        params.put("locationMaterialId", locationMaterialId);
        LocationMaterialVO row = locationDAO.selectLocationMaterialForUpdate(params);
        if (row == null) {
            throw invalidMaterialRow();
        }
        return row;
    }

    private void clearOtherDefaults(Map<String, Object> key, Long materialId, Long userId) throws Exception {
        Map<String, Object> params = new HashMap<String, Object>(key);
        params.put("materialId", materialId);
        params.put("userId", userId);
        locationDAO.clearOtherDefaults(params);
    }

    private void updateDefault(Map<String, Object> params) throws Exception {
        try {
            locationDAO.updateLocationMaterialDefault(params);
        } catch (DuplicateKeyException ex) {
            throw conflict("다른 사용자가 먼저 기본 위치를 변경했습니다. 다시 조회해 주세요.");
        }
    }

    /** 변경 이력 스냅샷을 새 객체로 읽는다(변경 전·후가 같은 객체를 가리키지 않게). */
    private LocationVO freshSnapshot(Long tenantId, Long locationId) throws Exception {
        Map<String, Object> idParams = params(tenantId);
        idParams.put("locationId", locationId);
        return snapshot(tenantId, locationDAO.selectLocation(idParams));
    }

    /** 변경 이력 스냅샷: Location 값 + 지정 품목 목록. */
    private LocationVO snapshot(Long tenantId, LocationVO location) throws Exception {
        if (location == null) {
            throw notFound();
        }
        location.setMaterials(locationDAO.selectLocationMaterials(locationKey(tenantId, location)));
        return location;
    }

    private Map<String, Object> valueParams(Long tenantId, Long userId, LocationSaveRowVO row) {
        Map<String, Object> params = params(tenantId);
        params.put("locationName", requireName(row.getLocationName()));
        params.put("useAt", normalizeFlag(row.getUseAt(), "Y"));
        params.put("sortOrder", row.getSortOrder() == null ? Integer.valueOf(0) : row.getSortOrder());
        params.put("remark", validateRemark(row.getRemark()));
        params.put("userId", userId);
        return params;
    }

    private static Map<String, Object> locationKey(Long tenantId, LocationVO location) {
        Map<String, Object> params = params(tenantId);
        params.put("warehouseId", location.getWarehouseId());
        params.put("locationCode", location.getLocationCode());
        return params;
    }

    private void requireWarehouse(Long tenantId, Long warehouseId) throws Exception {
        if (warehouseId == null) {
            throw new IllegalArgumentException("창고를 선택해 주세요.");
        }
        Map<String, Object> params = params(tenantId);
        params.put("warehouseId", warehouseId);
        if (!locationDAO.existsWarehouse(params)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "창고를 찾을 수 없습니다.");
        }
    }

    private static void requireEditable(LocationVO location) {
        if (isSystem(location)) {
            throw new IllegalArgumentException("미지정 Location은 변경하거나 삭제할 수 없습니다.");
        }
    }

    private static boolean isSystem(LocationVO location) {
        return "Y".equals(location.getSystemAt());
    }

    static String requireCode(String value) {
        String code = value == null ? "" : value.trim();
        if (code.isEmpty()) {
            throw new IllegalArgumentException("Location 코드를 입력해 주세요.");
        }
        if (code.length() > CODE_MAX_LENGTH) {
            throw new IllegalArgumentException("Location 코드는 " + CODE_MAX_LENGTH + "자까지 입력할 수 있습니다.");
        }
        return code;
    }

    static String requireName(String value) {
        String name = value == null ? "" : value.trim();
        if (name.isEmpty()) {
            throw new IllegalArgumentException("Location 이름을 입력해 주세요.");
        }
        if (name.length() > NAME_MAX_LENGTH) {
            throw new IllegalArgumentException("Location 이름은 " + NAME_MAX_LENGTH + "자까지 입력할 수 있습니다.");
        }
        return name;
    }

    private static String validateRemark(String value) {
        String remark = trimToNull(value);
        if (remark != null && remark.length() > REMARK_MAX_LENGTH) {
            throw new IllegalArgumentException("비고는 " + REMARK_MAX_LENGTH + "자까지 입력할 수 있습니다.");
        }
        return remark;
    }

    private static String normalizeFlag(String value, String defaultValue) {
        if (!StringUtils.hasText(value)) {
            return defaultValue;
        }
        String normalized = value.trim().toUpperCase(Locale.ROOT);
        if (!"Y".equals(normalized) && !"N".equals(normalized)) {
            throw new IllegalArgumentException("여부 값은 Y 또는 N이어야 합니다.");
        }
        return normalized;
    }

    private static String normalizeSearchFlag(String value) {
        return StringUtils.hasText(value) ? normalizeFlag(value, null) : null;
    }

    private static String trimToNull(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }

    private static String docNo(LocationVO location) {
        String warehouseCode = location.getWarehouseCode() == null ? "" : location.getWarehouseCode();
        return warehouseCode + "/" + location.getLocationCode();
    }

    /** 변경 이력의 변경자는 로그인 코드다. 찾지 못하면 사용자 ID를 그대로 쓴다(창고관리와 같은 방식). */
    private String historyUser(Long tenantId, Long userId) {
        if (userId == null) {
            return null;
        }
        try {
            Map<String, Object> params = params(tenantId);
            params.put("userId", userId);
            String loginCode = locationDAO.selectLoginCodeByUserId(params);
            return StringUtils.hasText(loginCode) ? loginCode : String.valueOf(userId);
        } catch (Exception ex) {
            return String.valueOf(userId);
        }
    }

    private static Map<String, Object> params(Long tenantId) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        return params;
    }

    private static <T> List<T> nonNull(List<T> values) {
        return values == null ? Collections.<T>emptyList() : values;
    }

    private static void requireTenant(Long tenantId) {
        if (tenantId == null) {
            throw new IllegalArgumentException("테넌트 정보가 없습니다.");
        }
    }

    private static IllegalArgumentException invalidMaterialRow() {
        return new IllegalArgumentException("품목 지정 정보가 올바르지 않습니다. 다시 조회해 주세요.");
    }

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Location을 찾을 수 없습니다.");
    }

    private static ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }
}
