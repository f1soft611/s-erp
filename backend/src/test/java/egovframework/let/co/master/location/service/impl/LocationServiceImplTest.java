package egovframework.let.co.master.location.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.co.master.location.domain.model.LocationBatchSaveRequestVO;
import egovframework.let.co.master.location.domain.model.LocationBatchSaveResultVO;
import egovframework.let.co.master.location.domain.model.LocationDefaultVO;
import egovframework.let.co.master.location.domain.model.LocationDefaultsVO;
import egovframework.let.co.master.location.domain.model.LocationMaterialBatchSaveRequestVO;
import egovframework.let.co.master.location.domain.model.LocationMaterialSaveRowVO;
import egovframework.let.co.master.location.domain.model.LocationMaterialVO;
import egovframework.let.co.master.location.domain.model.LocationSaveRowVO;
import egovframework.let.co.master.location.domain.model.LocationVO;
import egovframework.let.co.master.location.domain.repository.LocationDAO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.policies.service.SystemPolicyService;

/** 사양서 docs/spec/20261204/20261204_014_창고Location_품목기본위치_상세사양서.md 3·7·9절 */
class LocationServiceImplTest {

    private static final Long TENANT = 1L;
    private static final Long USER = 9L;
    private static final Long WAREHOUSE = 3L;

    private LocationDAO dao;
    private SystemPolicyService policy;
    private SystemChangeHistoryService history;
    private LocationServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        dao = mock(LocationDAO.class);
        policy = mock(SystemPolicyService.class);
        history = mock(SystemChangeHistoryService.class);
        service = new LocationServiceImpl(dao, policy, history);
        when(dao.existsWarehouse(anyMap())).thenReturn(true);
        when(dao.existsMaterial(anyMap())).thenReturn(true);
        when(dao.selectLoginCodeByUserId(anyMap())).thenReturn("admin");
        when(dao.selectLocationList(anyMap())).thenReturn(Collections.<LocationVO>emptyList());
        when(dao.selectLocationMaterials(anyMap())).thenReturn(new ArrayList<LocationMaterialVO>());
        when(dao.updateLocation(anyMap())).thenReturn(1);
        when(dao.deleteLocation(anyMap())).thenReturn(1);
        when(dao.disableLocation(anyMap())).thenReturn(1);
    }

    // ---- Location 등록·수정·삭제 ----

    @Test
    void createInsertsAUserLocationAndRecordsHistory() throws Exception {
        when(dao.insertLocation(anyMap())).thenReturn(50L);
        when(dao.selectLocation(argThat(p -> Long.valueOf(50L).equals(p.get("locationId"))))).thenReturn(location(50L, "A-01", "N", "Y"));

        LocationBatchSaveResultVO result = service.saveBatch(TENANT, USER, batch(created(" A-01 ", "A구역 1열"), null, null));

        assertThat(result.getCreatedCount()).isEqualTo(1);
        verify(dao).insertLocation(argThat(p -> "A-01".equals(p.get("locationCode")) && "A구역 1열".equals(p.get("locationName"))
                && "Y".equals(p.get("useAt")) && Integer.valueOf(0).equals(p.get("sortOrder"))
                && WAREHOUSE.equals(p.get("warehouseId")) && USER.equals(p.get("userId"))));
        verify(history).recordCreate(eq(ChangeDoc.WAREHOUSE_LOCATION), eq(TENANT), eq("admin"), eq(50L),
                eq("001/A-01"), any());
    }

    @Test
    void createValidatesCodeNameAndDuplicates() throws Exception {
        assertBadRequest(() -> service.saveBatch(TENANT, USER, batch(created("  ", "이름"), null, null)));
        assertBadRequest(() -> service.saveBatch(TENANT, USER, batch(created(repeat('A', 51), "이름"), null, null)));
        assertBadRequest(() -> service.saveBatch(TENANT, USER, batch(created("A-01", " "), null, null)));
        assertBadRequest(() -> service.saveBatch(TENANT, USER,
                batch(Arrays.asList(created("A-01", "x").get(0), created("A-01", "y").get(0)), null, null)));

        when(dao.selectLocationByCode(anyMap())).thenReturn(location(7L, "A-01", "N", "Y"));
        assertStatus(HttpStatus.CONFLICT, () -> service.saveBatch(TENANT, USER, batch(created("A-01", "x"), null, null)));

        when(dao.selectLocationByCode(anyMap())).thenReturn(null);
        when(dao.insertLocation(anyMap())).thenThrow(new DuplicateKeyException("uq_warehouse_location_key"));
        assertStatus(HttpStatus.CONFLICT, () -> service.saveBatch(TENANT, USER, batch(created("A-02", "x"), null, null)));
        verifyNoInteractions(history);
    }

    @Test
    void unknownWarehouseIs404() throws Exception {
        when(dao.existsWarehouse(anyMap())).thenReturn(false);
        assertStatus(HttpStatus.NOT_FOUND, () -> service.saveBatch(TENANT, USER, batch(created("A-01", "x"), null, null)));
        assertStatus(HttpStatus.NOT_FOUND, () -> service.listLocations(TENANT, WAREHOUSE, null, null));
        assertStatus(HttpStatus.NOT_FOUND, () -> service.listPickerOptions(TENANT, WAREHOUSE, null, null));
    }

    @Test
    void updateChangesOnlyEditableValuesAndRejectsCodeChangesAndSystemRows() throws Exception {
        LocationVO current = location(10L, "A-01", "N", "Y");
        when(dao.selectLocationForUpdate(anyMap())).thenReturn(current);
        when(dao.selectLocation(anyMap())).thenReturn(location(10L, "A-01", "N", "N"));

        LocationSaveRowVO row = row(10L, "A-01", "A구역", "N");
        LocationBatchSaveResultVO result = service.saveBatch(TENANT, USER, batch(null, Arrays.asList(row), null));

        assertThat(result.getUpdatedCount()).isEqualTo(1);
        verify(dao).updateLocation(argThat(p -> "N".equals(p.get("useAt")) && "A구역".equals(p.get("locationName"))
                && Long.valueOf(10L).equals(p.get("locationId"))));
        ArgumentCaptor<Object> before = ArgumentCaptor.forClass(Object.class);
        ArgumentCaptor<Object> after = ArgumentCaptor.forClass(Object.class);
        verify(history).recordUpdate(eq(ChangeDoc.WAREHOUSE_LOCATION), eq(TENANT), eq("admin"), eq(10L), eq("001/A-01"),
                before.capture(), after.capture());
        assertThat(before.getValue()).isNotSameAs(after.getValue());

        when(dao.selectLocationForUpdate(anyMap())).thenReturn(location(10L, "A-01", "N", "Y"));
        assertBadRequest(() -> service.saveBatch(TENANT, USER, batch(null, Arrays.asList(row(10L, "A-09", "x", "Y")), null)));

        when(dao.selectLocationForUpdate(anyMap())).thenReturn(location(11L, "", "Y", "Y"));
        assertBadRequest(() -> service.saveBatch(TENANT, USER, batch(null, Arrays.asList(row(11L, "", "x", "Y")), null)));
        assertBadRequest(() -> service.saveBatch(TENANT, USER, batch(null, null, Arrays.asList(11L))));

        LocationVO otherWarehouse = location(12L, "B-01", "N", "Y");
        otherWarehouse.setWarehouseId(99L);
        when(dao.selectLocationForUpdate(anyMap())).thenReturn(otherWarehouse);
        assertBadRequest(() -> service.saveBatch(TENANT, USER, batch(null, null, Arrays.asList(12L))));
    }

    @Test
    void deleteWithoutReferencesDeletesTheRow() throws Exception {
        when(dao.selectLocationForUpdate(anyMap())).thenReturn(location(10L, "A-01", "N", "Y"));
        when(dao.existsLocationReference(anyMap())).thenReturn(false);

        LocationBatchSaveResultVO result = service.saveBatch(TENANT, USER, batch(null, null, Arrays.asList(10L)));

        assertThat(result.getDeletedCount()).isEqualTo(1);
        assertThat(result.getDisabledCount()).isZero();
        verify(dao).deleteLocation(argThat(p -> Long.valueOf(10L).equals(p.get("locationId"))));
        verify(dao, never()).disableLocation(anyMap());
        verify(history).recordDelete(eq(ChangeDoc.WAREHOUSE_LOCATION), eq(TENANT), eq("admin"), eq(10L), eq("001/A-01"), any());
    }

    @Test
    void deleteWithReferencesSwitchesToUnusedInstead() throws Exception {
        when(dao.selectLocationForUpdate(anyMap())).thenReturn(location(10L, "A-01", "N", "Y"));
        when(dao.selectLocation(anyMap())).thenReturn(location(10L, "A-01", "N", "N"));
        when(dao.existsLocationReference(argThat(p -> WAREHOUSE.equals(p.get("warehouseId"))
                && "A-01".equals(p.get("locationCode")) && TENANT.equals(p.get("tenantId"))))).thenReturn(true);

        LocationBatchSaveResultVO result = service.saveBatch(TENANT, USER, batch(null, null, Arrays.asList(10L)));

        assertThat(result.getDisabledCount()).isEqualTo(1);
        assertThat(result.getDeletedCount()).isZero();
        verify(dao).disableLocation(argThat(p -> Long.valueOf(10L).equals(p.get("locationId")) && USER.equals(p.get("userId"))));
        verify(dao, never()).deleteLocation(anyMap());
        verify(history).recordUpdate(eq(ChangeDoc.WAREHOUSE_LOCATION), eq(TENANT), eq("admin"), eq(10L), eq("001/A-01"),
                any(), any());
        verify(history, never()).recordDelete(any(), any(), any(), any(), any(), any());
    }

    // ---- 품목 지정 ----

    @Test
    void materialsCannotBeAssignedToTheUnassignedRowOrAnUnusedLocation() throws Exception {
        when(dao.selectLocationForUpdate(anyMap())).thenReturn(location(11L, "", "Y", "Y"));
        assertBadRequest(() -> service.saveMaterials(TENANT, USER, 11L, materials(create(100L, "N"))));

        when(dao.selectLocationForUpdate(anyMap())).thenReturn(location(10L, "A-01", "N", "N"));
        when(dao.selectLocation(anyMap())).thenReturn(location(10L, "A-01", "N", "N"));
        assertBadRequest(() -> service.saveMaterials(TENANT, USER, 10L, materials(create(100L, "N"))));
        verify(dao, never()).insertLocationMaterial(anyMap());
    }

    @Test
    void settingADefaultClearsTheOtherDefaultOfTheSameItemAndWarehouseFirst() throws Exception {
        when(dao.selectLocationForUpdate(anyMap())).thenReturn(location(10L, "A-01", "N", "Y"));
        when(dao.selectLocation(anyMap())).thenAnswer(i -> location(10L, "A-01", "N", "Y"));

        service.saveMaterials(TENANT, USER, 10L, materials(create(100L, "Y")));

        InOrder order = inOrder(dao);
        order.verify(dao).clearOtherDefaults(argThat(p -> Long.valueOf(100L).equals(p.get("materialId"))
                && WAREHOUSE.equals(p.get("warehouseId")) && "A-01".equals(p.get("locationCode"))));
        order.verify(dao).insertLocationMaterial(argThat(p -> Long.valueOf(100L).equals(p.get("materialId"))
                && "Y".equals(p.get("defaultAt")) && "A-01".equals(p.get("locationCode"))));
        ArgumentCaptor<Object> before = ArgumentCaptor.forClass(Object.class);
        ArgumentCaptor<Object> after = ArgumentCaptor.forClass(Object.class);
        verify(history).recordUpdate(eq(ChangeDoc.WAREHOUSE_LOCATION), eq(TENANT), eq("admin"), eq(10L), eq("001/A-01"),
                before.capture(), after.capture());
        assertThat(before.getValue()).isNotSameAs(after.getValue());
    }

    @Test
    void anItemMayBeAssignedToSeveralLocationsButNotTwiceToTheSameOne() throws Exception {
        when(dao.selectLocationForUpdate(anyMap())).thenReturn(location(10L, "A-01", "N", "Y"));
        when(dao.selectLocation(anyMap())).thenAnswer(i -> location(10L, "A-01", "N", "Y"));
        // 다른 Location(B-01)에 이미 지정된 품목도 A-01에 지정할 수 있다(멀티위치). 중복 판단은 이 Location 기준이다.
        service.saveMaterials(TENANT, USER, 10L, materials(create(100L, "N")));
        verify(dao).insertLocationMaterial(anyMap());

        when(dao.selectLocationMaterials(anyMap())).thenReturn(Arrays.asList(assigned(5L, 100L, "N")));
        assertStatus(HttpStatus.CONFLICT, () -> service.saveMaterials(TENANT, USER, 10L, materials(create(100L, "N"))));

        when(dao.existsMaterial(anyMap())).thenReturn(false);
        assertBadRequest(() -> service.saveMaterials(TENANT, USER, 10L, materials(create(200L, "N"))));
    }

    @Test
    void anUnusedLocationCannotBecomeADefaultButCanBeReleased() throws Exception {
        when(dao.selectLocationForUpdate(anyMap())).thenReturn(location(10L, "A-01", "N", "N"));
        when(dao.selectLocation(anyMap())).thenAnswer(i -> location(10L, "A-01", "N", "N"));
        when(dao.selectLocationMaterialForUpdate(anyMap())).thenReturn(assigned(5L, 100L, "N"));

        LocationMaterialBatchSaveRequestVO setDefault = new LocationMaterialBatchSaveRequestVO();
        setDefault.setUpdated(Arrays.asList(update(5L, "Y")));
        assertBadRequest(() -> service.saveMaterials(TENANT, USER, 10L, setDefault));

        LocationMaterialBatchSaveRequestVO release = new LocationMaterialBatchSaveRequestVO();
        release.setDeleted(Arrays.asList(5L));
        service.saveMaterials(TENANT, USER, 10L, release);
        verify(dao).deleteLocationMaterial(argThat(p -> Long.valueOf(5L).equals(p.get("locationMaterialId"))));
    }

    @Test
    void rowsOfAnotherLocationAreRejected() throws Exception {
        when(dao.selectLocationForUpdate(anyMap())).thenReturn(location(10L, "A-01", "N", "Y"));
        when(dao.selectLocation(anyMap())).thenAnswer(i -> location(10L, "A-01", "N", "Y"));
        when(dao.selectLocationMaterialForUpdate(anyMap())).thenReturn(null);
        LocationMaterialBatchSaveRequestVO release = new LocationMaterialBatchSaveRequestVO();
        release.setDeleted(Arrays.asList(77L));
        assertBadRequest(() -> service.saveMaterials(TENANT, USER, 10L, release));
        verify(dao, never()).deleteLocationMaterial(anyMap());
    }

    // ---- 조회 ----

    @Test
    void defaultsAreEmptyWhenWmsIsOffAndDedupedWhenOn() throws Exception {
        when(policy.isWarehouseLocationEnabled(TENANT)).thenReturn(false);
        LocationDefaultsVO off = service.listDefaults(TENANT, Arrays.asList(1L, 2L));
        assertThat(off.isWmsEnabled()).isFalse();
        assertThat(off.getDefaults()).isEmpty();
        verify(dao, never()).selectDefaults(anyMap());

        when(policy.isWarehouseLocationEnabled(TENANT)).thenReturn(true);
        LocationDefaultVO row = new LocationDefaultVO();
        row.setMaterialId(1L);
        when(dao.selectDefaults(anyMap())).thenReturn(Arrays.asList(row));
        LocationDefaultsVO on = service.listDefaults(TENANT, Arrays.asList(1L, 1L, null, -3L, 2L));
        assertThat(on.isWmsEnabled()).isTrue();
        assertThat(on.getDefaults()).hasSize(1);
        verify(dao).selectDefaults(argThat(p -> Arrays.asList(1L, 2L).equals(p.get("materialIds"))));
    }

    @Test
    void pickerPassesWarehouseItemAndTrimmedKeyword() throws Exception {
        service.listPickerOptions(TENANT, WAREHOUSE, 100L, "  A- ");
        verify(dao).selectPickerOptions(argThat(p -> WAREHOUSE.equals(p.get("warehouseId"))
                && Long.valueOf(100L).equals(p.get("materialId")) && "A-".equals(p.get("keyword"))));
    }

    @Test
    void unassignedRowAndDefaultLookups() throws Exception {
        service.createUnassigned(TENANT, WAREHOUSE, USER);
        verify(dao).insertUnassigned(argThat(p -> WAREHOUSE.equals(p.get("warehouseId")) && TENANT.equals(p.get("tenantId"))
                && USER.equals(p.get("userId"))));

        when(dao.selectDefaultLocationCode(anyMap())).thenReturn(null);
        assertThat(service.findDefaultLocationCode(TENANT, WAREHOUSE, 100L)).isEmpty();
        when(dao.selectDefaultLocationCode(anyMap())).thenReturn("A-01");
        assertThat(service.findDefaultLocationCode(TENANT, WAREHOUSE, 100L)).isEqualTo("A-01");
        assertThat(service.findDefaultLocationCode(TENANT, null, 100L)).isEmpty();
    }

    @Test
    void searchFlagMustBeYOrN() {
        assertBadRequest(() -> service.listLocations(TENANT, WAREHOUSE, null, "X"));
    }

    // ---- helpers ----

    private static LocationVO location(Long id, String code, String systemAt, String useAt) {
        LocationVO vo = new LocationVO();
        vo.setLocationId(id);
        vo.setWarehouseId(WAREHOUSE);
        vo.setWarehouseCode("001");
        vo.setLocationCode(code);
        vo.setLocationName("Y".equals(systemAt) ? "미지정" : code + " 이름");
        vo.setSystemAt(systemAt);
        vo.setUseAt(useAt);
        vo.setSortOrder(0);
        return vo;
    }

    private static LocationMaterialVO assigned(Long id, Long materialId, String defaultAt) {
        LocationMaterialVO vo = new LocationMaterialVO();
        vo.setLocationMaterialId(id);
        vo.setMaterialId(materialId);
        vo.setDefaultAt(defaultAt);
        return vo;
    }

    private static List<LocationSaveRowVO> created(String code, String name) {
        return Arrays.asList(row(null, code, name, null));
    }

    private static LocationSaveRowVO row(Long id, String code, String name, String useAt) {
        LocationSaveRowVO row = new LocationSaveRowVO();
        row.setLocationId(id);
        row.setLocationCode(code);
        row.setLocationName(name);
        row.setUseAt(useAt);
        return row;
    }

    private static LocationBatchSaveRequestVO batch(List<LocationSaveRowVO> created, List<LocationSaveRowVO> updated,
            List<Long> deleted) {
        LocationBatchSaveRequestVO request = new LocationBatchSaveRequestVO();
        request.setWarehouseId(WAREHOUSE);
        request.setCreated(created);
        request.setUpdated(updated);
        request.setDeleted(deleted);
        return request;
    }

    private static LocationMaterialSaveRowVO create(Long materialId, String defaultAt) {
        LocationMaterialSaveRowVO row = new LocationMaterialSaveRowVO();
        row.setMaterialId(materialId);
        row.setDefaultAt(defaultAt);
        return row;
    }

    private static LocationMaterialSaveRowVO update(Long id, String defaultAt) {
        LocationMaterialSaveRowVO row = new LocationMaterialSaveRowVO();
        row.setLocationMaterialId(id);
        row.setDefaultAt(defaultAt);
        return row;
    }

    private static LocationMaterialBatchSaveRequestVO materials(LocationMaterialSaveRowVO... created) {
        LocationMaterialBatchSaveRequestVO request = new LocationMaterialBatchSaveRequestVO();
        request.setCreated(Arrays.asList(created));
        return request;
    }

    private static String repeat(char c, int count) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < count; i++) {
            sb.append(c);
        }
        return sb.toString();
    }

    private static void assertBadRequest(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOf(IllegalArgumentException.class);
    }

    private static void assertStatus(HttpStatus status, org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(ResponseStatusException.class,
                ex -> assertThat(ex.getStatus()).isEqualTo(status));
    }

}
