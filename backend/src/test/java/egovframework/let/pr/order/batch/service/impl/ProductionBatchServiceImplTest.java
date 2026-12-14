package egovframework.let.pr.order.batch.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.co.master.workstandard.domain.model.WorkStandardFormulaVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardSubMaterialVO;
import egovframework.let.co.master.workstandard.service.WorkStandardService;
import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.pr.order.batch.domain.model.ProductionBatchGenerateRequestVO;
import egovframework.let.pr.order.batch.domain.model.ProductionBatchMaterialVO;
import egovframework.let.pr.order.batch.domain.model.ProductionBatchPreviewRequestVO;
import egovframework.let.pr.order.batch.domain.model.ProductionBatchPreviewResultVO;
import egovframework.let.pr.order.batch.domain.model.ProductionBatchUpdateRequestVO;
import egovframework.let.pr.order.batch.domain.model.ProductionBatchVO;
import egovframework.let.pr.order.batch.domain.model.ProductionMaterialSummaryVO;
import egovframework.let.pr.order.batch.domain.repository.ProductionBatchDAO;
import egovframework.let.pr.order.create.domain.model.ProductionMaterialPreviewRefVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageMaterialVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageVO;
import egovframework.let.pr.order.create.domain.repository.ProductionPackageDAO;

class ProductionBatchServiceImplTest {
    private static final Long TENANT_ID = 7L;
    private static final String USER_ID = "jkpark";

    private final ProductionBatchDAO batchDAO = mock(ProductionBatchDAO.class);
    private final ProductionPackageDAO packageDAO = mock(ProductionPackageDAO.class);
    private final WorkStandardService workStandardService = mock(WorkStandardService.class);
    private final IdSequenceService idSequenceService = mock(IdSequenceService.class);
    private final SystemChangeHistoryService changeHistory = mock(SystemChangeHistoryService.class);
    private ProductionBatchServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        service = new ProductionBatchServiceImpl(batchDAO, packageDAO, workStandardService, idSequenceService,
                changeHistory);
        when(batchDAO.selectBatchIdsLinkedToPackages(anyMap())).thenReturn(Collections.<Long>emptyList());
        when(packageDAO.existsPackageMaterials(anyMap())).thenReturn(false);
        when(workStandardService.getLatestSubMaterial(org.mockito.ArgumentMatchers.eq(TENANT_ID),
                org.mockito.ArgumentMatchers.anyLong())).thenReturn(Collections.<WorkStandardSubMaterialVO>emptyList());
    }

    @Test
    void generateBatchesDistributesRemainderToLastBatch() throws Exception {
        // 30판, 배치수 4 -> 7,7,7,9
        when(packageDAO.selectPackagesByIds(anyMap())).thenReturn(Arrays.asList(
                pkg(1L, 131L, new BigDecimal("4000"), new BigDecimal("200"), LocalDate.of(2026, 12, 11)),
                pkg(2L, 131L, new BigDecimal("1000"), new BigDecimal("100"), LocalDate.of(2026, 12, 11))));
        when(workStandardService.getLatestFormula(TENANT_ID, 131L))
                .thenReturn(Collections.singletonList(formula(111L, "55", "11")));
        when(idSequenceService.nextValue(anyString(), anyString(), anyString())).thenReturn(1L, 2L, 3L, 4L);
        when(batchDAO.insertBatch(anyMap())).thenReturn(101L, 102L, 103L, 104L);
        when(batchDAO.selectBatchById(anyMap()))
                .thenAnswer(invocation -> batchFor((Long) ((java.util.Map<?, ?>) invocation.getArgument(0))
                        .get("productionBatchId")));

        ProductionBatchGenerateRequestVO request = new ProductionBatchGenerateRequestVO();
        ProductionBatchGenerateRequestVO.GroupRequest group = new ProductionBatchGenerateRequestVO.GroupRequest();
        group.setGroupMaterialId(131L);
        group.setPackageIds(Arrays.asList(1L, 2L));
        group.setBatchCount(4);
        request.setGroups(Collections.singletonList(group));

        List<ProductionBatchVO> created = service.generateBatches(TENANT_ID, USER_ID, request);

        assertThat(created).hasSize(4);
        verify(batchDAO).insertBatch(org.mockito.ArgumentMatchers.argThat(p -> new BigDecimal("7")
                .equals(p.get("batchQty")) && Integer.valueOf(1).equals(p.get("batchSeq"))));
        verify(batchDAO).insertBatch(org.mockito.ArgumentMatchers.argThat(p -> new BigDecimal("9")
                .equals(p.get("batchQty")) && Integer.valueOf(4).equals(p.get("batchSeq"))));
        verify(batchDAO).insertBatchMaterials(org.mockito.ArgumentMatchers.argThat(p -> {
            @SuppressWarnings("unchecked")
            List<ProductionBatchMaterialVO> rows = (List<ProductionBatchMaterialVO>) p.get("rows");
            return rows.size() == 4 && rows.get(0).getPlannedQty().compareTo(new BigDecimal("77.0000")) == 0;
        }));
        verify(batchDAO).insertLinks(org.mockito.ArgumentMatchers.argThat(p -> {
            @SuppressWarnings("unchecked")
            List<java.util.Map<String, Object>> rows = (List<java.util.Map<String, Object>>) p.get("rows");
            return rows.size() == 8; // 2 packages x 4 batches
        }));
    }

    @Test
    void generateBatchesUsesCountBasisWhenGroupUnitIsEaWithoutPlateQty() throws Exception {
        ProductionPackageVO pkg = pkg(1L, 131L, new BigDecimal("5000"), null, LocalDate.of(2026, 12, 11));
        pkg.setGroupUnit("EA");
        when(packageDAO.selectPackagesByIds(anyMap())).thenReturn(Collections.singletonList(pkg));
        when(workStandardService.getLatestFormula(TENANT_ID, 131L))
                .thenReturn(Collections.singletonList(formula(111L, "100", "1")));
        when(idSequenceService.nextValue(anyString(), anyString(), anyString())).thenReturn(1L);
        when(batchDAO.insertBatch(anyMap())).thenReturn(101L);
        when(batchDAO.selectBatchById(anyMap())).thenReturn(batchFor(101L));

        ProductionBatchGenerateRequestVO request = new ProductionBatchGenerateRequestVO();
        ProductionBatchGenerateRequestVO.GroupRequest group = new ProductionBatchGenerateRequestVO.GroupRequest();
        group.setGroupMaterialId(131L);
        group.setPackageIds(Collections.singletonList(1L));
        group.setBatchCount(1);
        request.setGroups(Collections.singletonList(group));

        service.generateBatches(TENANT_ID, USER_ID, request);

        verify(batchDAO).insertBatch(org.mockito.ArgumentMatchers.argThat(p ->
                new BigDecimal("5000").equals(p.get("batchQty"))
                        && "COUNT".equals(p.get("qtyBasis"))
                        && "EA".equals(p.get("qtyUnit"))));
    }

    @Test
    void generateBatchesUsesWeightBasisFromMaterialWeightWhenGroupUnitIsKg() throws Exception {
        ProductionPackageVO pkg = pkg(1L, 131L, new BigDecimal("5000"), null, LocalDate.of(2026, 12, 11));
        pkg.setGroupUnit("KG");
        pkg.setMaterialWeight(new BigDecimal("0.204"));
        when(packageDAO.selectPackagesByIds(anyMap())).thenReturn(Collections.singletonList(pkg));
        when(workStandardService.getLatestFormula(TENANT_ID, 131L))
                .thenReturn(Collections.singletonList(formula(111L, "100", "1")));
        when(idSequenceService.nextValue(anyString(), anyString(), anyString())).thenReturn(1L);
        when(batchDAO.insertBatch(anyMap())).thenReturn(101L);
        when(batchDAO.selectBatchById(anyMap())).thenReturn(batchFor(101L));

        ProductionBatchGenerateRequestVO request = new ProductionBatchGenerateRequestVO();
        ProductionBatchGenerateRequestVO.GroupRequest group = new ProductionBatchGenerateRequestVO.GroupRequest();
        group.setGroupMaterialId(131L);
        group.setPackageIds(Collections.singletonList(1L));
        group.setBatchCount(1);
        request.setGroups(Collections.singletonList(group));

        service.generateBatches(TENANT_ID, USER_ID, request);

        // 5000개 * 0.204kg = 1020kg
        verify(batchDAO).insertBatch(org.mockito.ArgumentMatchers.argThat(p ->
                new BigDecimal("1020").compareTo((BigDecimal) p.get("batchQty")) == 0
                        && "WEIGHT".equals(p.get("qtyBasis"))
                        && "KG".equals(p.get("qtyUnit"))));
    }

    @Test
    void generateBatchesUsesWeightBasisConvertsKgToGramsWhenGroupUnitIsG() throws Exception {
        ProductionPackageVO pkg = pkg(1L, 131L, new BigDecimal("10"), null, LocalDate.of(2026, 12, 11));
        pkg.setGroupUnit("G");
        pkg.setMaterialWeight(new BigDecimal("0.5"));
        when(packageDAO.selectPackagesByIds(anyMap())).thenReturn(Collections.singletonList(pkg));
        when(workStandardService.getLatestFormula(TENANT_ID, 131L))
                .thenReturn(Collections.singletonList(formula(111L, "100", "1")));
        when(idSequenceService.nextValue(anyString(), anyString(), anyString())).thenReturn(1L);
        when(batchDAO.insertBatch(anyMap())).thenReturn(101L);
        when(batchDAO.selectBatchById(anyMap())).thenReturn(batchFor(101L));

        ProductionBatchGenerateRequestVO request = new ProductionBatchGenerateRequestVO();
        ProductionBatchGenerateRequestVO.GroupRequest group = new ProductionBatchGenerateRequestVO.GroupRequest();
        group.setGroupMaterialId(131L);
        group.setPackageIds(Collections.singletonList(1L));
        group.setBatchCount(1);
        request.setGroups(Collections.singletonList(group));

        service.generateBatches(TENANT_ID, USER_ID, request);

        // 10개 * 0.5kg = 5kg = 5000g (품군 단위가 G이므로 kg 저장값을 1000배 해서 g로 환산)
        verify(batchDAO).insertBatch(org.mockito.ArgumentMatchers.argThat(p ->
                new BigDecimal("5000").compareTo((BigDecimal) p.get("batchQty")) == 0
                        && "WEIGHT".equals(p.get("qtyBasis"))
                        && "G".equals(p.get("qtyUnit"))));
    }

    @Test
    void generateBatchesAllowsWeightBasisBatchCountGreaterThanWholeNumberTotal() throws Exception {
        ProductionPackageVO pkg = pkg(1L, 131L, new BigDecimal("5000"), null, LocalDate.of(2026, 12, 11));
        pkg.setGroupUnit("KG");
        pkg.setMaterialWeight(new BigDecimal("0.0005"));
        when(packageDAO.selectPackagesByIds(anyMap())).thenReturn(Collections.singletonList(pkg));
        when(workStandardService.getLatestFormula(TENANT_ID, 131L))
                .thenReturn(Collections.singletonList(formula(111L, "100", "1")));
        when(idSequenceService.nextValue(anyString(), anyString(), anyString())).thenReturn(1L, 2L, 3L);
        when(batchDAO.insertBatch(anyMap())).thenReturn(101L, 102L, 103L);
        when(batchDAO.selectBatchById(anyMap()))
                .thenAnswer(invocation -> batchFor((Long) ((java.util.Map<?, ?>) invocation.getArgument(0))
                        .get("productionBatchId")));

        ProductionBatchGenerateRequestVO request = new ProductionBatchGenerateRequestVO();
        ProductionBatchGenerateRequestVO.GroupRequest group = new ProductionBatchGenerateRequestVO.GroupRequest();
        group.setGroupMaterialId(131L);
        group.setPackageIds(Collections.singletonList(1L));
        // 5000개 * 0.0005kg = 2.5kg 총량인데 배치수 3 > 2.5 -> 중량기준은 가드 예외 대상이 아니므로 통과해야 한다.
        group.setBatchCount(3);
        request.setGroups(Collections.singletonList(group));

        List<ProductionBatchVO> created = service.generateBatches(TENANT_ID, USER_ID, request);

        assertThat(created).hasSize(3);
        verify(batchDAO, org.mockito.Mockito.times(3)).insertBatch(anyMap());
    }

    @Test
    void generateBatchesRejectsBatchCountGreaterThanTotalQty() throws Exception {
        when(packageDAO.selectPackagesByIds(anyMap())).thenReturn(Collections.singletonList(
                pkg(1L, 131L, new BigDecimal("300"), new BigDecimal("200"), LocalDate.of(2026, 12, 11))));

        assertThatThrownBy(() -> service.generateBatches(TENANT_ID, USER_ID, requestFor(131L, 5, 1L)))
                .isInstanceOf(ResponseStatusException.class);
        verify(batchDAO, never()).insertBatch(anyMap());
    }

    @Test
    void generateBatchesRejectsMissingPlateQty() throws Exception {
        when(packageDAO.selectPackagesByIds(anyMap())).thenReturn(Collections.singletonList(
                pkg(1L, 131L, new BigDecimal("4000"), null, LocalDate.of(2026, 12, 11))));

        assertThatThrownBy(() -> service.generateBatches(TENANT_ID, USER_ID, requestFor(131L, 1, 1L)))
                .isInstanceOf(ResponseStatusException.class);
        verify(batchDAO, never()).insertBatch(anyMap());
    }

    @Test
    void generateBatchesRejectsMissingContentWeight() throws Exception {
        when(packageDAO.selectPackagesByIds(anyMap())).thenReturn(Collections.singletonList(
                pkg(1L, 131L, new BigDecimal("4000"), new BigDecimal("200"), LocalDate.of(2026, 12, 11))));
        WorkStandardFormulaVO withoutWeight = formula(111L, "55", null);
        when(workStandardService.getLatestFormula(TENANT_ID, 131L))
                .thenReturn(Collections.singletonList(withoutWeight));

        assertThatThrownBy(() -> service.generateBatches(TENANT_ID, USER_ID, requestFor(131L, 1, 1L)))
                .isInstanceOf(ResponseStatusException.class);
        verify(batchDAO, never()).insertBatch(anyMap());
    }

    @Test
    void generateBatchesRejectsMixedProductionDtWithinGroup() throws Exception {
        when(packageDAO.selectPackagesByIds(anyMap())).thenReturn(Arrays.asList(
                pkg(1L, 131L, new BigDecimal("4000"), new BigDecimal("200"), LocalDate.of(2026, 12, 11)),
                pkg(2L, 131L, new BigDecimal("1000"), new BigDecimal("100"), LocalDate.of(2026, 12, 12))));

        assertThatThrownBy(() -> service.generateBatches(TENANT_ID, USER_ID, requestFor(131L, 1, 1L, 2L)))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void generateBatchesRejectsGroupMaterialMismatch() throws Exception {
        when(packageDAO.selectPackagesByIds(anyMap())).thenReturn(Collections.singletonList(
                pkg(1L, 132L, new BigDecimal("4000"), new BigDecimal("200"), LocalDate.of(2026, 12, 11))));

        assertThatThrownBy(() -> service.generateBatches(TENANT_ID, USER_ID, requestFor(131L, 1, 1L)))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void generateBatchesRejectsDuplicatePackageAcrossGroups() throws Exception {
        when(packageDAO.selectPackagesByIds(anyMap())).thenReturn(Collections.singletonList(
                pkg(1L, 131L, new BigDecimal("4000"), new BigDecimal("200"), LocalDate.of(2026, 12, 11))));
        when(workStandardService.getLatestFormula(TENANT_ID, 131L))
                .thenReturn(Collections.singletonList(formula(111L, "55", "11")));
        when(idSequenceService.nextValue(anyString(), anyString(), anyString())).thenReturn(1L);
        when(batchDAO.insertBatch(anyMap())).thenReturn(101L);
        when(batchDAO.selectBatchById(anyMap())).thenReturn(batchFor(101L));

        ProductionBatchGenerateRequestVO request = new ProductionBatchGenerateRequestVO();
        ProductionBatchGenerateRequestVO.GroupRequest groupA = new ProductionBatchGenerateRequestVO.GroupRequest();
        groupA.setGroupMaterialId(131L);
        groupA.setPackageIds(Collections.singletonList(1L));
        groupA.setBatchCount(1);
        ProductionBatchGenerateRequestVO.GroupRequest groupB = new ProductionBatchGenerateRequestVO.GroupRequest();
        groupB.setGroupMaterialId(131L);
        groupB.setPackageIds(Collections.singletonList(1L));
        groupB.setBatchCount(1);
        request.setGroups(Arrays.asList(groupA, groupB));

        assertThatThrownBy(() -> service.generateBatches(TENANT_ID, USER_ID, request))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void generateBatchesCleansUpOrphanedPriorBatches() throws Exception {
        when(packageDAO.selectPackagesByIds(anyMap())).thenReturn(Collections.singletonList(
                pkg(1L, 131L, new BigDecimal("2000"), new BigDecimal("200"), LocalDate.of(2026, 12, 11))));
        when(workStandardService.getLatestFormula(TENANT_ID, 131L))
                .thenReturn(Collections.singletonList(formula(111L, "55", "11")));
        when(idSequenceService.nextValue(anyString(), anyString(), anyString())).thenReturn(5L);
        when(batchDAO.insertBatch(anyMap())).thenReturn(201L);
        when(batchDAO.selectBatchById(anyMap())).thenReturn(batchFor(201L));
        when(batchDAO.selectBatchIdsLinkedToPackages(anyMap())).thenReturn(Collections.singletonList(999L));
        when(batchDAO.selectOrphanBatchIds(anyMap())).thenReturn(Collections.singletonList(999L));

        service.generateBatches(TENANT_ID, USER_ID, requestFor(131L, 1, 1L));

        verify(batchDAO).deleteLinksByPackageIds(anyMap());
        verify(batchDAO).deleteBatchMaterialsByBatchIds(org.mockito.ArgumentMatchers.argThat(p ->
                Collections.singletonList(999L).equals(p.get("batchIds"))));
        verify(batchDAO).cancelBatchesByIds(org.mockito.ArgumentMatchers.argThat(p ->
                Collections.singletonList(999L).equals(p.get("batchIds"))));
    }

    @Test
    void updateBatchQtyRecalculatesPlannedQty() throws Exception {
        when(batchDAO.selectBatchById(anyMap())).thenReturn(batchFor(201L));
        when(batchDAO.updateBatchQty(anyMap())).thenReturn(1);
        ProductionBatchMaterialVO existingMaterial = new ProductionBatchMaterialVO();
        existingMaterial.setProductionBatchId(201L);
        existingMaterial.setMaterialId(111L);
        existingMaterial.setContentWeight(new BigDecimal("11"));
        when(batchDAO.selectBatchMaterials(anyMap())).thenReturn(Collections.singletonList(existingMaterial));

        ProductionBatchUpdateRequestVO payload = new ProductionBatchUpdateRequestVO();
        payload.setBatchQty(new BigDecimal("20"));

        service.updateBatchQty(TENANT_ID, USER_ID, 201L, payload);

        verify(batchDAO).insertBatchMaterials(org.mockito.ArgumentMatchers.argThat(p -> {
            @SuppressWarnings("unchecked")
            List<ProductionBatchMaterialVO> rows = (List<ProductionBatchMaterialVO>) p.get("rows");
            return rows.get(0).getPlannedQty().compareTo(new BigDecimal("220.0000")) == 0;
        }));
    }

    @Test
    void updateBatchQtyPassesThroughCancelAt() throws Exception {
        when(batchDAO.selectBatchById(anyMap())).thenReturn(batchFor(201L));
        when(batchDAO.updateBatchQty(anyMap())).thenReturn(1);
        when(batchDAO.selectBatchMaterials(anyMap())).thenReturn(Collections.emptyList());

        ProductionBatchUpdateRequestVO payload = new ProductionBatchUpdateRequestVO();
        payload.setBatchQty(new BigDecimal("10"));
        payload.setCancelAt("Y");

        service.updateBatchQty(TENANT_ID, USER_ID, 201L, payload);

        verify(batchDAO).updateBatchQty(org.mockito.ArgumentMatchers.argThat(p ->
                "Y".equals(p.get("cancelAt")) && new BigDecimal("10").equals(p.get("batchQty"))));
    }

    @Test
    void updateBatchQtyRejectsInvalidCancelAtValue() throws Exception {
        when(batchDAO.selectBatchById(anyMap())).thenReturn(batchFor(201L));

        ProductionBatchUpdateRequestVO payload = new ProductionBatchUpdateRequestVO();
        payload.setBatchQty(new BigDecimal("10"));
        payload.setCancelAt("취소");

        assertThatThrownBy(() -> service.updateBatchQty(TENANT_ID, USER_ID, 201L, payload))
                .isInstanceOf(ResponseStatusException.class);
        verify(batchDAO, never()).updateBatchQty(anyMap());
    }

    @Test
    void cancelBatchRemovesLinksAndMaterialsThenCancels() throws Exception {
        when(batchDAO.selectBatchById(anyMap())).thenReturn(batchFor(201L));
        when(batchDAO.cancelBatch(anyMap())).thenReturn(1);

        service.cancelBatch(TENANT_ID, USER_ID, 201L);

        verify(batchDAO).deleteLinksByBatchId(anyMap());
        verify(batchDAO).deleteBatchMaterialsByBatchIds(anyMap());
        verify(batchDAO).cancelBatch(anyMap());
    }

    @Test
    void listMaterialSummaryMergesBatchAndPackageMaterials() throws Exception {
        ProductionBatchMaterialVO batchMaterial = new ProductionBatchMaterialVO();
        batchMaterial.setBatchNo("PB-20261211-0001");
        batchMaterial.setMaterialName("카카오매스");
        batchMaterial.setPlannedQty(new BigDecimal("100"));
        when(batchDAO.selectBatchMaterialsByProductionDt(anyMap()))
                .thenReturn(Collections.singletonList(batchMaterial));
        ProductionPackageMaterialVO packageMaterial = new ProductionPackageMaterialVO();
        packageMaterial.setPackageNo("PP-20261211-0001");
        packageMaterial.setMaterialName("내포일");
        packageMaterial.setPlannedQty(new BigDecimal("4000"));
        when(packageDAO.selectPackageMaterialsByProductionDt(anyMap()))
                .thenReturn(Collections.singletonList(packageMaterial));

        List<ProductionMaterialSummaryVO> summary = service.listMaterialSummary(TENANT_ID,
                LocalDate.of(2026, 12, 11), null, null);

        assertThat(summary).extracting("category").containsExactly("원자재", "부자재");
        assertThat(summary).extracting("sourceNo").containsExactly("PB-20261211-0001", "PP-20261211-0001");
    }

    private ProductionBatchGenerateRequestVO requestFor(Long groupMaterialId, int batchCount, Long... packageIds) {
        ProductionBatchGenerateRequestVO request = new ProductionBatchGenerateRequestVO();
        ProductionBatchGenerateRequestVO.GroupRequest group = new ProductionBatchGenerateRequestVO.GroupRequest();
        group.setGroupMaterialId(groupMaterialId);
        group.setPackageIds(Arrays.asList(packageIds));
        group.setBatchCount(batchCount);
        request.setGroups(Collections.singletonList(group));
        return request;
    }

    @Test
    void previewBatchesComputesTotalQtyAndMaterialSummaryWithoutPersisting() throws Exception {
        when(packageDAO.selectMaterialPreviewRefs(anyMap())).thenReturn(Arrays.asList(
                previewRef(201L, 131L, new BigDecimal("200")),
                previewRef(202L, 131L, new BigDecimal("100"))));
        when(workStandardService.getLatestFormula(TENANT_ID, 131L))
                .thenReturn(Collections.singletonList(formula(111L, "55", "11")));

        ProductionBatchPreviewRequestVO request = new ProductionBatchPreviewRequestVO();
        ProductionBatchPreviewRequestVO.RowRequest row1 = new ProductionBatchPreviewRequestVO.RowRequest();
        row1.setMaterialId(201L);
        row1.setQtyEa(new BigDecimal("4000"));
        ProductionBatchPreviewRequestVO.RowRequest row2 = new ProductionBatchPreviewRequestVO.RowRequest();
        row2.setMaterialId(202L);
        row2.setQtyEa(new BigDecimal("1000"));
        request.setRows(Arrays.asList(row1, row2));

        ProductionBatchPreviewResultVO result = service.previewBatches(TENANT_ID, request);

        assertThat(result.getGroups()).hasSize(1);
        ProductionBatchPreviewResultVO.GroupPreview group = result.getGroups().get(0);
        assertThat(group.getBlocked()).isFalse();
        // 4000/200 + 1000/100 = 20 + 10 = 30판
        assertThat(group.getTotalQty()).isEqualByComparingTo("30");
        assertThat(result.getMaterialSummary()).anySatisfy(item -> {
            assertThat(item.getCategory()).isEqualTo("원자재");
            assertThat(item.getPlannedQty()).isEqualByComparingTo("330.0000");
        });
        verify(batchDAO, never()).insertBatch(anyMap());
        verify(batchDAO, never()).insertBatchMaterials(anyMap());
    }

    @Test
    void previewBatchesUsesCountBasisWhenGroupUnitIsEa() throws Exception {
        ProductionMaterialPreviewRefVO ref = previewRef(201L, 131L, null);
        ref.setGroupUnit("EA");
        when(packageDAO.selectMaterialPreviewRefs(anyMap())).thenReturn(Collections.singletonList(ref));
        when(workStandardService.getLatestFormula(TENANT_ID, 131L))
                .thenReturn(Collections.singletonList(formula(111L, "100", "2")));

        ProductionBatchPreviewRequestVO request = new ProductionBatchPreviewRequestVO();
        ProductionBatchPreviewRequestVO.RowRequest row1 = new ProductionBatchPreviewRequestVO.RowRequest();
        row1.setMaterialId(201L);
        row1.setQtyEa(new BigDecimal("5000"));
        request.setRows(Collections.singletonList(row1));

        ProductionBatchPreviewResultVO result = service.previewBatches(TENANT_ID, request);

        ProductionBatchPreviewResultVO.GroupPreview group = result.getGroups().get(0);
        assertThat(group.getBlocked()).isFalse();
        assertThat(group.getQtyBasis()).isEqualTo("COUNT");
        assertThat(group.getTotalQty()).isEqualByComparingTo("5000");
        assertThat(result.getMaterialSummary()).anySatisfy(item ->
                assertThat(item.getPlannedQty()).isEqualByComparingTo("10000.0000"));
    }

    @Test
    void previewBatchesUsesWeightBasisWhenGroupUnitIsKg() throws Exception {
        ProductionMaterialPreviewRefVO ref = previewRef(201L, 131L, null);
        ref.setGroupUnit("KG");
        ref.setMaterialWeight(new BigDecimal("0.204"));
        when(packageDAO.selectMaterialPreviewRefs(anyMap())).thenReturn(Collections.singletonList(ref));
        when(workStandardService.getLatestFormula(TENANT_ID, 131L))
                .thenReturn(Collections.singletonList(formula(111L, "100", "1")));

        ProductionBatchPreviewRequestVO request = new ProductionBatchPreviewRequestVO();
        ProductionBatchPreviewRequestVO.RowRequest row1 = new ProductionBatchPreviewRequestVO.RowRequest();
        row1.setMaterialId(201L);
        row1.setQtyEa(new BigDecimal("5000"));
        request.setRows(Collections.singletonList(row1));

        ProductionBatchPreviewResultVO result = service.previewBatches(TENANT_ID, request);

        ProductionBatchPreviewResultVO.GroupPreview group = result.getGroups().get(0);
        assertThat(group.getQtyBasis()).isEqualTo("WEIGHT");
        // 5000 * 0.204kg = 1020kg
        assertThat(group.getTotalQty()).isEqualByComparingTo("1020");
    }

    @Test
    void previewBatchesMarksGroupBlockedWhenPlateQtyMissing() throws Exception {
        when(packageDAO.selectMaterialPreviewRefs(anyMap())).thenReturn(Collections.singletonList(
                previewRef(201L, 131L, null)));

        ProductionBatchPreviewRequestVO request = new ProductionBatchPreviewRequestVO();
        ProductionBatchPreviewRequestVO.RowRequest row1 = new ProductionBatchPreviewRequestVO.RowRequest();
        row1.setMaterialId(201L);
        row1.setQtyEa(new BigDecimal("4000"));
        request.setRows(Collections.singletonList(row1));

        ProductionBatchPreviewResultVO result = service.previewBatches(TENANT_ID, request);

        assertThat(result.getGroups()).hasSize(1);
        assertThat(result.getGroups().get(0).getBlocked()).isTrue();
        assertThat(result.getGroups().get(0).getBlockedReason()).isNotBlank();
        assertThat(result.getMaterialSummary()).noneMatch(item -> "원자재".equals(item.getCategory()));
    }

    private ProductionMaterialPreviewRefVO previewRef(Long materialId, Long groupMaterialId, BigDecimal plateQty) {
        ProductionMaterialPreviewRefVO ref = new ProductionMaterialPreviewRefVO();
        ref.setMaterialId(materialId);
        ref.setMaterialName("제품" + materialId);
        ref.setUnit("EA");
        ref.setPlateQty(plateQty);
        ref.setGroupMaterialId(groupMaterialId);
        ref.setGroupMaterialName("품군" + groupMaterialId);
        return ref;
    }

    @Test
    void resolveBasisPrefersExplicitPlateUnit() {
        assertThat(service.resolveBasisForTest("PLATE", false)).isEqualTo("PLATE");
    }

    @Test
    void resolveBasisFallsBackToPlateWhenPlateQtyExistsEvenIfUnitIsNotPlate() {
        // 과도기: unit을 아직 PLATE로 안 바꿨어도 판당수량이 있으면 판 기준으로 본다.
        assertThat(service.resolveBasisForTest("EA", true)).isEqualTo("PLATE");
    }

    @Test
    void resolveBasisIsWeightForKgOrGUnit() {
        assertThat(service.resolveBasisForTest("KG", false)).isEqualTo("WEIGHT");
        assertThat(service.resolveBasisForTest("G", false)).isEqualTo("WEIGHT");
    }

    @Test
    void resolveBasisIsCountForEverythingElse() {
        assertThat(service.resolveBasisForTest("EA", false)).isEqualTo("COUNT");
        assertThat(service.resolveBasisForTest("SET", false)).isEqualTo("COUNT");
    }

    @Test
    void distributeQtyForTestDoesNotRoundUpCountBasis() {
        List<BigDecimal> result = service.distributeQtyForTest(new BigDecimal("10.4"), 1, "COUNT");
        assertThat(result.get(0)).isEqualByComparingTo("10");
    }

    @Test
    void distributeQtyForTestStillRoundsUpPlateBasis() {
        List<BigDecimal> result = service.distributeQtyForTest(new BigDecimal("10.4"), 1, "PLATE");
        assertThat(result.get(0)).isEqualByComparingTo("11");
    }

    @Test
    void distributeQtyForTestRejectsOverflowTotal() {
        assertThatThrownBy(() -> service.distributeQtyForTest(new BigDecimal("99999999999"), 1, "COUNT"))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void basisUnitLabelForTestReturnsEmptyStringNotNullWhenGroupUnitMissing() {
        String result = service.basisUnitLabelForTest("COUNT", null);
        assertThat(result).isEqualTo("");
    }

    private ProductionPackageVO pkg(Long id, Long groupMaterialId, BigDecimal qtyEa, BigDecimal plateQty,
            LocalDate productionDt) {
        ProductionPackageVO vo = new ProductionPackageVO();
        vo.setProductionPackageId(id);
        vo.setGroupMaterialId(groupMaterialId);
        vo.setMaterialId(100L + id);
        vo.setMaterialName("제품" + id);
        vo.setQtyEa(qtyEa);
        vo.setPlateQty(plateQty);
        vo.setProductionDt(productionDt);
        return vo;
    }

    private WorkStandardFormulaVO formula(Long materialId, String contentPercent, String contentWeight) {
        WorkStandardFormulaVO vo = new WorkStandardFormulaVO();
        vo.setMaterialId(materialId);
        vo.setMaterialName("원료" + materialId);
        vo.setBomType("PURCHASE");
        vo.setContentPercent(new BigDecimal(contentPercent));
        vo.setContentWeight(contentWeight == null ? null : new BigDecimal(contentWeight));
        vo.setUnit("KG");
        vo.setInputOrder("가");
        return vo;
    }

    private ProductionBatchVO batchFor(Long id) {
        ProductionBatchVO vo = new ProductionBatchVO();
        vo.setProductionBatchId(id);
        vo.setUseAt("Y");
        return vo;
    }
}
