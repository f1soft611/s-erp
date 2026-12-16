package egovframework.let.pr.order.create.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.co.master.workstandard.domain.model.WorkStandardHeaderVO;
import egovframework.let.co.master.workstandard.service.WorkStandardService;
import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.pr.order.create.domain.model.ProductionMaterialRefVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageCreateRequestVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageCreateResultVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageSaveRowVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageUpdateRequestVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageVO;
import egovframework.let.pr.order.create.domain.model.ProductionSalesOrderCandidateVO;
import egovframework.let.pr.order.create.domain.repository.ProductionPackageDAO;
import egovframework.let.pr.order.batch.domain.repository.ProductionBatchDAO;

class ProductionPackageServiceImplTest {
    private static final Long TENANT_ID = 7L;
    private static final String USER_ID = "jkpark";

    private final ProductionPackageDAO dao = mock(ProductionPackageDAO.class);
    private final ProductionBatchDAO batchDAO = mock(ProductionBatchDAO.class);
    private final WorkStandardService workStandardService = mock(WorkStandardService.class);
    private final IdSequenceService idSequenceService = mock(IdSequenceService.class);
    private final SystemChangeHistoryService changeHistory = mock(SystemChangeHistoryService.class);
    private ProductionPackageServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        service = new ProductionPackageServiceImpl(dao, batchDAO, workStandardService, idSequenceService, changeHistory);
        when(idSequenceService.nextValue(anyString(), anyString(), anyString())).thenReturn(1L);
    }

    @Test
    void listSalesOrderCandidatesRejectsReversedDateRange() {
        assertThatThrownBy(() -> service.listSalesOrderCandidates(TENANT_ID,
                LocalDate.of(2026, 12, 10), LocalDate.of(2026, 12, 1), null))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void listSalesOrderCandidatesDelegatesToDao() throws Exception {
        when(dao.selectSalesOrderCandidates(anyMap())).thenReturn(Collections.singletonList(candidate(1L, 2L)));

        List<ProductionSalesOrderCandidateVO> rows = service.listSalesOrderCandidates(TENANT_ID,
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 10), "다크");

        assertThat(rows).hasSize(1);
        verify(dao).selectSalesOrderCandidates(org.mockito.ArgumentMatchers.argThat(params ->
                TENANT_ID.equals(params.get("tenantId")) && "다크".equals(params.get("keyword"))));
    }

    @Test
    void listPackagesRejectsReversedDateRange() {
        assertThatThrownBy(() -> service.listPackages(TENANT_ID, null,
                LocalDate.of(2026, 12, 10), LocalDate.of(2026, 12, 1), null))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void listPackagesDelegatesDateRangeToDao() throws Exception {
        when(dao.selectPackages(anyMap())).thenReturn(Collections.emptyList());

        service.listPackages(TENANT_ID, null, LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 10), null);

        verify(dao).selectPackages(org.mockito.ArgumentMatchers.argThat(params ->
                LocalDate.of(2026, 12, 1).equals(params.get("productionDtFrom"))
                        && LocalDate.of(2026, 12, 10).equals(params.get("productionDtTo"))));
    }

    @Test
    void listWorkStandardCandidatesMergesChildAndSingleSortedByName() throws Exception {
        WorkStandardHeaderVO child = headerWithName("나중 품목");
        WorkStandardHeaderVO single = headerWithName("가장 품목");
        when(workStandardService.listWorkStandards(org.mockito.ArgumentMatchers.eq(TENANT_ID),
                org.mockito.ArgumentMatchers.argThat(c -> "child".equals(c.getItemKind()))))
                .thenReturn(Collections.singletonList(child));
        when(workStandardService.listWorkStandards(org.mockito.ArgumentMatchers.eq(TENANT_ID),
                org.mockito.ArgumentMatchers.argThat(c -> "single".equals(c.getItemKind()))))
                .thenReturn(Collections.singletonList(single));

        List<WorkStandardHeaderVO> result = service.listWorkStandardCandidates(TENANT_ID, null);

        assertThat(result).extracting("materialName").containsExactly("가장 품목", "나중 품목");
    }

    @Test
    void createPackagesFromSalesOrderUsesCandidateMaterialAndGroup() throws Exception {
        ProductionSalesOrderCandidateVO candidate = candidate(10L, 200L);
        when(dao.selectSalesOrderCandidateByDetailId(anyMap())).thenReturn(candidate);
        when(dao.selectMaterialRef(anyMap())).thenReturn(materialRef(200L, 131L));
        when(dao.insertPackage(anyMap())).thenReturn(501L);
        when(dao.selectPackageById(anyMap())).thenReturn(savedPackage(501L));

        ProductionPackageSaveRowVO row = new ProductionPackageSaveRowVO();
        row.setSourceType("SALES_ORDER");
        row.setSalesOrderDetailId(10L);
        row.setProductionDt(LocalDate.of(2026, 12, 11));
        row.setQtyEa(new BigDecimal("4000"));

        ProductionPackageCreateRequestVO payload = new ProductionPackageCreateRequestVO();
        payload.setRows(Collections.singletonList(row));

        ProductionPackageCreateResultVO result = service.createPackages(TENANT_ID, USER_ID, payload);

        assertThat(result.getItems()).hasSize(1);
        assertThat(result.getOverProducedLineNos()).isEmpty();
        verify(dao).insertPackage(org.mockito.ArgumentMatchers.argThat(params ->
                Long.valueOf(200L).equals(params.get("materialId"))
                        && Long.valueOf(131L).equals(params.get("groupMaterialId"))
                        && Long.valueOf(10L).equals(params.get("salesOrderDetailId"))
                        && "SALES_ORDER".equals(params.get("sourceType"))));
    }

    @Test
    void createPackagesFallsBackToSelfAsGroupWhenMaterialHasNoParent() throws Exception {
        when(dao.selectMaterialRef(anyMap())).thenReturn(materialRef(200L, null));
        when(dao.insertPackage(anyMap())).thenReturn(501L);
        when(dao.selectPackageById(anyMap())).thenReturn(savedPackage(501L));

        ProductionPackageSaveRowVO row = new ProductionPackageSaveRowVO();
        row.setSourceType("DIRECT");
        row.setMaterialId(200L);
        row.setProductionDt(LocalDate.of(2026, 12, 11));
        row.setQtyEa(BigDecimal.TEN);
        ProductionPackageCreateRequestVO payload = new ProductionPackageCreateRequestVO();
        payload.setRows(Collections.singletonList(row));

        service.createPackages(TENANT_ID, USER_ID, payload);

        verify(dao).insertPackage(org.mockito.ArgumentMatchers.argThat(params ->
                Long.valueOf(200L).equals(params.get("materialId"))
                        && Long.valueOf(200L).equals(params.get("groupMaterialId"))));
    }

    @Test
    void createPackagesFlagsOverProducedLineAfterInsert() throws Exception {
        ProductionSalesOrderCandidateVO beforeInsert = candidate(10L, 200L);
        ProductionSalesOrderCandidateVO afterInsert = candidate(10L, 200L);
        afterInsert.setRemainQty(new BigDecimal("-500"));
        when(dao.selectSalesOrderCandidateByDetailId(anyMap())).thenReturn(beforeInsert, afterInsert);
        when(dao.selectMaterialRef(anyMap())).thenReturn(materialRef(200L, 131L));
        when(dao.insertPackage(anyMap())).thenReturn(501L);
        when(dao.selectPackageById(anyMap())).thenReturn(savedPackage(501L));

        ProductionPackageSaveRowVO row = new ProductionPackageSaveRowVO();
        row.setSourceType("SALES_ORDER");
        row.setSalesOrderDetailId(10L);
        row.setProductionDt(LocalDate.of(2026, 12, 11));
        row.setQtyEa(new BigDecimal("9000"));
        ProductionPackageCreateRequestVO payload = new ProductionPackageCreateRequestVO();
        payload.setRows(Collections.singletonList(row));

        ProductionPackageCreateResultVO result = service.createPackages(TENANT_ID, USER_ID, payload);

        assertThat(result.getOverProducedLineNos()).containsExactly(1);
    }

    @Test
    void createPackagesDirectRequiresMaterialId() throws Exception {
        ProductionPackageSaveRowVO row = new ProductionPackageSaveRowVO();
        row.setSourceType("DIRECT");
        row.setProductionDt(LocalDate.of(2026, 12, 11));
        row.setQtyEa(BigDecimal.TEN);
        ProductionPackageCreateRequestVO payload = new ProductionPackageCreateRequestVO();
        payload.setRows(Collections.singletonList(row));

        assertThatThrownBy(() -> service.createPackages(TENANT_ID, USER_ID, payload))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInsert();
    }

    @Test
    void createPackagesRejectsNonPositiveQty() throws Exception {
        ProductionPackageSaveRowVO row = new ProductionPackageSaveRowVO();
        row.setSourceType("DIRECT");
        row.setMaterialId(135L);
        row.setProductionDt(LocalDate.of(2026, 12, 11));
        row.setQtyEa(BigDecimal.ZERO);
        ProductionPackageCreateRequestVO payload = new ProductionPackageCreateRequestVO();
        payload.setRows(Collections.singletonList(row));

        assertThatThrownBy(() -> service.createPackages(TENANT_ID, USER_ID, payload))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInsert();
    }

    @Test
    void createPackagesRejectsEmptyRows() {
        ProductionPackageCreateRequestVO payload = new ProductionPackageCreateRequestVO();
        payload.setRows(new ArrayList<ProductionPackageSaveRowVO>());

        assertThatThrownBy(() -> service.createPackages(TENANT_ID, USER_ID, payload))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void createPackagesRejectsMissingMaterial() throws Exception {
        when(dao.selectMaterialRef(anyMap())).thenReturn(null);
        ProductionPackageSaveRowVO row = new ProductionPackageSaveRowVO();
        row.setSourceType("DIRECT");
        row.setMaterialId(999L);
        row.setProductionDt(LocalDate.of(2026, 12, 11));
        row.setQtyEa(BigDecimal.TEN);
        ProductionPackageCreateRequestVO payload = new ProductionPackageCreateRequestVO();
        payload.setRows(Collections.singletonList(row));

        assertThatThrownBy(() -> service.createPackages(TENANT_ID, USER_ID, payload))
                .isInstanceOf(ResponseStatusException.class);
        verifyNoInsert();
    }

    @Test
    void updatePackageRejectsWhenBatchLinked() throws Exception {
        ProductionPackageVO existing = savedPackage(501L);
        existing.setBatchCount(2);
        when(dao.selectPackageById(anyMap())).thenReturn(existing);
        ProductionPackageUpdateRequestVO payload = new ProductionPackageUpdateRequestVO();
        payload.setQtyEa(new BigDecimal("100"));

        assertThatThrownBy(() -> service.updatePackage(TENANT_ID, USER_ID, 501L, payload))
                .isInstanceOf(ResponseStatusException.class);
        verify(dao, never()).updatePackage(anyMap());
    }

    @Test
    void updatePackageRejectsWhenCanceled() throws Exception {
        ProductionPackageVO existing = savedPackage(501L);
        existing.setUseAt("N");
        when(dao.selectPackageById(anyMap())).thenReturn(existing);
        ProductionPackageUpdateRequestVO payload = new ProductionPackageUpdateRequestVO();
        payload.setQtyEa(new BigDecimal("100"));

        assertThatThrownBy(() -> service.updatePackage(TENANT_ID, USER_ID, 501L, payload))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void updatePackageSucceeds() throws Exception {
        when(dao.selectPackageById(anyMap())).thenReturn(savedPackage(501L));
        when(dao.updatePackage(anyMap())).thenReturn(1);
        ProductionPackageUpdateRequestVO payload = new ProductionPackageUpdateRequestVO();
        payload.setQtyEa(new BigDecimal("100"));

        ProductionPackageVO result = service.updatePackage(TENANT_ID, USER_ID, 501L, payload);

        assertThat(result.getProductionPackageId()).isEqualTo(501L);
        verify(dao, times(2)).selectPackageById(anyMap());
    }

    @Test
    void updatePackageAllowsCancelAtWhenBatchLinkedAsLongAsQtyAndDeliveryUnchanged() throws Exception {
        ProductionPackageVO existing = savedPackage(501L);
        existing.setBatchCount(2);
        existing.setQtyEa(new BigDecimal("100"));
        existing.setCancelAt("N");
        existing.setOutsourcedAt("N");
        when(dao.selectPackageById(anyMap())).thenReturn(existing);
        when(dao.updatePackage(anyMap())).thenReturn(1);
        ProductionPackageUpdateRequestVO payload = new ProductionPackageUpdateRequestVO();
        payload.setQtyEa(new BigDecimal("100"));
        payload.setCancelAt("Y");

        service.updatePackage(TENANT_ID, USER_ID, 501L, payload);

        verify(dao).updatePackage(org.mockito.ArgumentMatchers.argThat(params ->
                "Y".equals(params.get("cancelAt")) && "N".equals(params.get("outsourcedAt"))));
    }

    @Test
    void updatePackageRejectsInvalidCancelAtValue() throws Exception {
        ProductionPackageVO existing = savedPackage(501L);
        existing.setQtyEa(new BigDecimal("100"));
        when(dao.selectPackageById(anyMap())).thenReturn(existing);
        ProductionPackageUpdateRequestVO payload = new ProductionPackageUpdateRequestVO();
        payload.setQtyEa(new BigDecimal("100"));
        payload.setCancelAt("X");

        assertThatThrownBy(() -> service.updatePackage(TENANT_ID, USER_ID, 501L, payload))
                .isInstanceOf(ResponseStatusException.class);
        verify(dao, never()).updatePackage(anyMap());
    }

    @Test
    void cancelPackageRejectsWhenBatchLinked() throws Exception {
        ProductionPackageVO existing = savedPackage(501L);
        existing.setBatchCount(1);
        when(dao.selectPackageById(anyMap())).thenReturn(existing);

        assertThatThrownBy(() -> service.cancelPackage(TENANT_ID, USER_ID, 501L))
                .isInstanceOf(ResponseStatusException.class);
        verify(dao, never()).cancelPackage(anyMap());
    }

    @Test
    void cancelPackageSucceeds() throws Exception {
        when(dao.selectPackageById(anyMap())).thenReturn(savedPackage(501L));
        when(dao.cancelPackage(anyMap())).thenReturn(1);

        service.cancelPackage(TENANT_ID, USER_ID, 501L);

        verify(dao).cancelPackage(anyMap());
    }

    private void verifyNoInsert() throws Exception {
        verify(dao, never()).insertPackage(anyMap());
    }

    private ProductionSalesOrderCandidateVO candidate(Long salesOrderDetailId, Long materialId) {
        ProductionSalesOrderCandidateVO row = new ProductionSalesOrderCandidateVO();
        row.setSalesOrderId(1L);
        row.setSalesOrderDetailId(salesOrderDetailId);
        row.setMaterialId(materialId);
        row.setCustomerId(5L);
        row.setOrderQty(new BigDecimal("4000"));
        row.setProducedQty(BigDecimal.ZERO);
        row.setRemainQty(new BigDecimal("4000"));
        return row;
    }

    private ProductionMaterialRefVO materialRef(Long materialId, Long parentMaterialId) {
        ProductionMaterialRefVO ref = new ProductionMaterialRefVO();
        ref.setMaterialId(materialId);
        ref.setMaterialTypeCode("PRODUCT");
        ref.setUseAt("Y");
        ref.setDeleteStatus("N");
        ref.setParentMaterialId(parentMaterialId);
        return ref;
    }

    private ProductionPackageVO savedPackage(Long id) {
        ProductionPackageVO vo = new ProductionPackageVO();
        vo.setProductionPackageId(id);
        vo.setPackageNo("PP-20261211-0001");
        vo.setUseAt("Y");
        vo.setBatchCount(0);
        return vo;
    }

    private WorkStandardHeaderVO headerWithName(String materialName) {
        WorkStandardHeaderVO header = new WorkStandardHeaderVO();
        header.setMaterialName(materialName);
        return header;
    }
}
