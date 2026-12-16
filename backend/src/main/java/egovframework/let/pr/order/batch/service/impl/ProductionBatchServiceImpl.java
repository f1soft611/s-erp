package egovframework.let.pr.order.batch.service.impl;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.co.master.workstandard.domain.model.WorkStandardFormulaVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardSubMaterialVO;
import egovframework.let.co.master.workstandard.service.WorkStandardService;
import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.pr.order.batch.domain.model.ProductionBatchGenerateRequestVO;
import egovframework.let.pr.order.batch.domain.model.ProductionBatchMaterialVO;
import egovframework.let.pr.order.batch.domain.model.ProductionBatchPreviewRequestVO;
import egovframework.let.pr.order.batch.domain.model.ProductionBatchPreviewResultVO;
import egovframework.let.pr.order.batch.domain.model.ProductionBatchUpdateRequestVO;
import egovframework.let.pr.order.batch.domain.model.ProductionBatchVO;
import egovframework.let.pr.order.batch.domain.model.ProductionMaterialSummaryVO;
import egovframework.let.pr.order.batch.domain.repository.ProductionBatchDAO;
import egovframework.let.pr.order.batch.service.ProductionBatchService;
import egovframework.let.pr.order.create.domain.model.ProductionMaterialPreviewRefVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageMaterialVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageVO;
import egovframework.let.pr.order.create.domain.repository.ProductionPackageDAO;

/**
 * 생산지시 배치(공정계획) 생성(품군 그룹핑 + 배치수 분배), M:N 링크 저장,
 * 원자재·포장재 소요량 계산을 처리하는 서비스 구현 클래스.
 *
 * @author S-ERP
 * @since 2026.12.10
 * @version 1.0
 */
@Service("productionBatchService")
public class ProductionBatchServiceImpl extends EgovAbstractServiceImpl implements ProductionBatchService {

    private static final String BATCH_NO_GENERATOR_KEY = "PRODUCTION_BATCH_NO";
    private static final int NO_MAX_LENGTH = 30;
    private static final int DIVIDE_SCALE = 10;
    /** 품군 unit 값(공통코드 ITEM_UNIT) 중 판 기준을 뜻하는 코드. */
    private static final String UNIT_PLATE = "PLATE";
    private static final String UNIT_KG = "KG";
    private static final String UNIT_G = "G";

    private final ProductionBatchDAO batchDAO;
    private final ProductionPackageDAO packageDAO;
    private final WorkStandardService workStandardService;
    private final IdSequenceService idSequenceService;
    private final SystemChangeHistoryService changeHistory;

    public ProductionBatchServiceImpl(ProductionBatchDAO batchDAO, ProductionPackageDAO packageDAO,
            WorkStandardService workStandardService, IdSequenceService idSequenceService,
            SystemChangeHistoryService changeHistory) {
        this.batchDAO = batchDAO;
        this.packageDAO = packageDAO;
        this.workStandardService = workStandardService;
        this.idSequenceService = idSequenceService;
        this.changeHistory = changeHistory;
    }

    @Override
    public List<ProductionBatchVO> listBatches(Long tenantId, LocalDate productionDt, LocalDate productionDtFrom,
            LocalDate productionDtTo, String keyword) throws Exception {
        requireTenant(tenantId);
        if (productionDtFrom != null && productionDtTo != null && productionDtFrom.isAfter(productionDtTo)) {
            throw badRequest("생산일자 시작일은 종료일보다 늦을 수 없습니다.");
        }
        Map<String, Object> params = tenantParams(tenantId);
        params.put("productionDt", productionDt);
        params.put("productionDtFrom", productionDtFrom);
        params.put("productionDtTo", productionDtTo);
        params.put("keyword", normalize(keyword));
        return batchDAO.selectBatches(params);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public List<ProductionBatchVO> generateBatches(Long tenantId, String userId,
            ProductionBatchGenerateRequestVO payload) throws Exception {
        requirePrincipal(tenantId, userId);
        if (payload == null || payload.getGroups() == null || payload.getGroups().isEmpty()) {
            throw badRequest("공정계획을 생성할 품군이 없습니다.");
        }
        List<Long> allCreatedBatchIds = new ArrayList<Long>();
        Set<Long> seenPackageIds = new HashSet<Long>();
        for (ProductionBatchGenerateRequestVO.GroupRequest group : payload.getGroups()) {
            allCreatedBatchIds.addAll(generateOneGroup(tenantId, userId, group, seenPackageIds));
        }
        List<ProductionBatchVO> created = new ArrayList<ProductionBatchVO>();
        for (Long id : allCreatedBatchIds) {
            created.add(getBatch(tenantId, id));
        }
        for (ProductionBatchVO batch : created) {
            final ProductionBatchVO snapshot = batch;
            changeHistory.recordCreateWithSnapshot(ChangeDoc.PRODUCTION_BATCH, tenantId, userId,
                    snapshot.getProductionBatchId(), snapshot.getBatchNo(), () -> snapshot);
        }
        return created;
    }

    private List<Long> generateOneGroup(Long tenantId, String userId,
            ProductionBatchGenerateRequestVO.GroupRequest group, Set<Long> seenPackageIds) throws Exception {
        if (group == null || group.getGroupMaterialId() == null) {
            throw badRequest("품군을 확인할 수 없습니다.");
        }
        if (group.getPackageIds() == null || group.getPackageIds().isEmpty()) {
            throw badRequest("포장계획을 선택해 주세요.");
        }
        if (group.getBatchCount() == null || group.getBatchCount() < 1) {
            throw badRequest("배치수는 1 이상이어야 합니다.");
        }
        List<Long> packageIds = new ArrayList<Long>(new LinkedHashSet<Long>(group.getPackageIds()));
        for (Long packageId : packageIds) {
            if (!seenPackageIds.add(packageId)) {
                throw badRequest("같은 포장계획을 여러 품군에 중복해서 담을 수 없습니다.");
            }
        }
        Map<String, Object> fetchParams = tenantParams(tenantId);
        fetchParams.put("packageIds", packageIds);
        List<ProductionPackageVO> packages = packageDAO.selectPackagesByIds(fetchParams);
        if (packages.size() != packageIds.size()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "포장계획이 변경되었습니다. 화면을 다시 조회해 주세요.");
        }
        LocalDate productionDt = null;
        String groupUnit = null;
        for (ProductionPackageVO pkg : packages) {
            if (!group.getGroupMaterialId().equals(pkg.getGroupMaterialId())) {
                throw badRequest("선택한 포장계획의 품군이 일치하지 않습니다.");
            }
            if (productionDt == null) {
                productionDt = pkg.getProductionDt();
            } else if (!productionDt.equals(pkg.getProductionDt())) {
                throw badRequest("같은 품군의 포장계획은 모두 같은 생산일자여야 합니다.");
            }
            if (groupUnit == null) {
                groupUnit = pkg.getGroupUnit();
            }
        }
        boolean hasPlateQty = packages.stream().anyMatch(p -> p.getPlateQty() != null && p.getPlateQty().signum() > 0);
        String basis = resolveBasis(groupUnit, hasPlateQty);
        String qtyUnit = basisUnitLabel(basis, groupUnit);

        BigDecimal totalQtyExact = BigDecimal.ZERO;
        if ("PLATE".equals(basis)) {
            for (ProductionPackageVO pkg : packages) {
                if (pkg.getPlateQty() == null || pkg.getPlateQty().signum() <= 0) {
                    throw badRequest("판당수량이 없어 배합계획을 만들 수 없습니다(" + pkg.getMaterialName()
                            + "). 품목관리에서 먼저 입력해 주세요.");
                }
                totalQtyExact = totalQtyExact.add(
                        pkg.getQtyEa().divide(pkg.getPlateQty(), DIVIDE_SCALE, RoundingMode.HALF_UP));
            }
            totalQtyExact = totalQtyExact.setScale(0, RoundingMode.CEILING);
        } else if ("WEIGHT".equals(basis)) {
            for (ProductionPackageVO pkg : packages) {
                if (pkg.getMaterialWeight() == null || pkg.getMaterialWeight().signum() <= 0) {
                    throw badRequest("품목 중량이 없어 배합계획을 만들 수 없습니다(" + pkg.getMaterialName()
                            + "). 품목관리에서 먼저 입력해 주세요.");
                }
                BigDecimal totalKg = pkg.getQtyEa().multiply(pkg.getMaterialWeight());
                BigDecimal converted = UNIT_G.equals(groupUnit) ? totalKg.multiply(new BigDecimal("1000")) : totalKg;
                totalQtyExact = totalQtyExact.add(converted.setScale(DIVIDE_SCALE, RoundingMode.HALF_UP));
            }
        } else {
            for (ProductionPackageVO pkg : packages) {
                totalQtyExact = totalQtyExact.add(pkg.getQtyEa());
            }
        }
        BigDecimal totalQty = totalQtyExact;

        int batchCount = group.getBatchCount();
        if (!"WEIGHT".equals(basis) && new BigDecimal(batchCount).compareTo(totalQty) > 0) {
            throw badRequest("배치수(" + batchCount + ")가 총 수량(" + totalQty + qtyUnit + ")보다 많습니다.");
        }

        List<WorkStandardFormulaVO> formulaRows = workStandardService.getLatestFormula(tenantId,
                group.getGroupMaterialId());
        if (formulaRows.isEmpty()) {
            throw badRequest("품군의 작업표준서(배합비)가 없습니다.");
        }
        for (WorkStandardFormulaVO formula : formulaRows) {
            if (formula.getContentWeight() == null) {
                throw badRequest("작업표준서에서 중량을 입력해 주세요(원료: " + formula.getMaterialName() + ").");
            }
        }

        regenerateCleanup(tenantId, userId, packageIds);

        List<BigDecimal> batchQtys = distributeQty(totalQty, batchCount, basis);
        List<Long> createdBatchIds = new ArrayList<Long>();
        List<ProductionBatchMaterialVO> allBatchMaterialRows = new ArrayList<ProductionBatchMaterialVO>();
        for (int seq = 1; seq <= batchCount; seq++) {
            BigDecimal qty = batchQtys.get(seq - 1);
            Map<String, Object> batchParams = tenantParams(tenantId);
            batchParams.put("batchNo", generateNo(BATCH_NO_GENERATOR_KEY, "PB", tenantId, productionDt, "배치 문서번호"));
            batchParams.put("productionDt", productionDt);
            batchParams.put("weighingDt", productionDt);
            batchParams.put("groupMaterialId", group.getGroupMaterialId());
            batchParams.put("batchSeq", seq);
            batchParams.put("batchQty", qty);
            batchParams.put("qtyBasis", basis);
            batchParams.put("qtyUnit", qtyUnit);
            batchParams.put("remark", null);
            batchParams.put("createdBy", userId);
            Long batchId = batchDAO.insertBatch(batchParams);
            if (batchId == null || batchId < 1L) {
                throw new IllegalStateException("배치 저장에 실패했습니다.");
            }
            createdBatchIds.add(batchId);
            for (WorkStandardFormulaVO formula : formulaRows) {
                ProductionBatchMaterialVO row = new ProductionBatchMaterialVO();
                row.setProductionBatchId(batchId);
                row.setMaterialId(formula.getMaterialId());
                row.setBomType(formula.getBomType());
                row.setContentPercent(formula.getContentPercent());
                row.setContentWeight(formula.getContentWeight());
                row.setPlannedQty(scale(formula.getContentWeight().multiply(qty)));
                row.setUnit(formula.getUnit());
                row.setInputOrder(formula.getInputOrder());
                allBatchMaterialRows.add(row);
            }
        }
        if (!allBatchMaterialRows.isEmpty()) {
            Map<String, Object> insertParams = tenantParams(tenantId);
            insertParams.put("rows", allBatchMaterialRows);
            insertParams.put("createdBy", userId);
            batchDAO.insertBatchMaterials(insertParams);
        }

        List<Map<String, Object>> linkRows = new ArrayList<Map<String, Object>>();
        for (Long packageId : packageIds) {
            for (Long batchId : createdBatchIds) {
                Map<String, Object> link = new HashMap<String, Object>();
                link.put("productionPackageId", packageId);
                link.put("productionBatchId", batchId);
                linkRows.add(link);
            }
        }
        Map<String, Object> linkParams = tenantParams(tenantId);
        linkParams.put("rows", linkRows);
        linkParams.put("createdBy", userId);
        batchDAO.insertLinks(linkParams);

        for (ProductionPackageVO pkg : packages) {
            Map<String, Object> existsParams = tenantParams(tenantId);
            existsParams.put("productionPackageId", pkg.getProductionPackageId());
            if (packageDAO.existsPackageMaterials(existsParams)) {
                continue;
            }
            List<WorkStandardSubMaterialVO> subRows = workStandardService.getLatestSubMaterial(tenantId,
                    pkg.getMaterialId());
            if (subRows.isEmpty()) {
                continue;
            }
            List<ProductionPackageMaterialVO> packageMaterialRows = new ArrayList<ProductionPackageMaterialVO>();
            for (WorkStandardSubMaterialVO sub : subRows) {
                ProductionPackageMaterialVO row = new ProductionPackageMaterialVO();
                row.setProductionPackageId(pkg.getProductionPackageId());
                row.setMaterialId(sub.getMaterialId());
                row.setBomType(sub.getBomType());
                row.setRequiredQty(sub.getRequiredQty());
                row.setPlannedQty(scale(sub.getRequiredQty().multiply(pkg.getQtyEa())));
                row.setUnit(sub.getUnit());
                packageMaterialRows.add(row);
            }
            Map<String, Object> insertPkgParams = tenantParams(tenantId);
            insertPkgParams.put("rows", packageMaterialRows);
            insertPkgParams.put("createdBy", userId);
            packageDAO.insertPackageMaterials(insertPkgParams);
        }

        return createdBatchIds;
    }

    /** 선택된 포장계획이 이미 배치에 연결돼 있으면 기존 연결을 끊고, 더 이상 아무 포장계획도 연결되지 않은(고아) 배치는 취소한다. */
    private void regenerateCleanup(Long tenantId, String userId, List<Long> packageIds) throws Exception {
        Map<String, Object> params = tenantParams(tenantId);
        params.put("packageIds", packageIds);
        List<Long> existingBatchIds = batchDAO.selectBatchIdsLinkedToPackages(params);
        if (existingBatchIds.isEmpty()) {
            return;
        }
        batchDAO.deleteLinksByPackageIds(params);
        Map<String, Object> orphanParams = tenantParams(tenantId);
        orphanParams.put("batchIds", existingBatchIds);
        List<Long> orphanIds = batchDAO.selectOrphanBatchIds(orphanParams);
        if (orphanIds.isEmpty()) {
            return;
        }
        Map<String, Object> deleteMaterialParams = tenantParams(tenantId);
        deleteMaterialParams.put("batchIds", orphanIds);
        batchDAO.deleteBatchMaterialsByBatchIds(deleteMaterialParams);
        Map<String, Object> cancelParams = tenantParams(tenantId);
        cancelParams.put("batchIds", orphanIds);
        cancelParams.put("updatedBy", userId);
        batchDAO.cancelBatchesByIds(cancelParams);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ProductionBatchVO updateBatchQty(Long tenantId, String userId, Long productionBatchId,
            ProductionBatchUpdateRequestVO payload) throws Exception {
        requirePrincipal(tenantId, userId);
        ProductionBatchVO existing = getBatch(tenantId, productionBatchId);
        if (!"Y".equals(existing.getUseAt())) {
            throw conflict("취소된 배치는 수정할 수 없습니다.");
        }
        if (payload == null || payload.getBatchQty() == null || payload.getBatchQty().signum() <= 0) {
            throw badRequest("배치수량은 0보다 커야 합니다.");
        }
        Map<String, Object> updateParams = tenantParams(tenantId);
        updateParams.put("productionBatchId", productionBatchId);
        updateParams.put("batchQty", payload.getBatchQty());
        updateParams.put("cancelAt", normalizeFlag(payload.getCancelAt(), existing.getCancelAt()));
        updateParams.put("updatedBy", userId);
        if (batchDAO.updateBatchQty(updateParams) != 1) {
            throw conflict("배치가 동시에 변경되었습니다. 다시 조회해 주세요.");
        }
        if (payload.getProductionDt() != null || payload.getWeighingDt() != null) {
            LocalDate nextProductionDt = payload.getProductionDt() != null
                    ? payload.getProductionDt() : existing.getProductionDt();
            LocalDate nextWeighingDt = payload.getWeighingDt() != null
                    ? payload.getWeighingDt() : existing.getWeighingDt();
            if (nextWeighingDt.isAfter(nextProductionDt)) {
                throw badRequest("계량일자는 배합일자보다 이전이거나 같아야 합니다.");
            }
            Map<String, Object> siblingParams = tenantParams(tenantId);
            siblingParams.put("productionBatchId", productionBatchId);
            List<ProductionPackageVO> siblings = packageDAO.selectPackagesByBatchId(siblingParams);
            for (ProductionPackageVO sibling : siblings) {
                if (nextProductionDt.isAfter(sibling.getProductionDt())) {
                    throw badRequest("연결된 포장계획(" + sibling.getPackageNo() + ")의 생산일자("
                            + sibling.getProductionDt() + ")보다 늦게는 배합일자를 바꿀 수 없습니다.");
                }
            }
            Map<String, Object> scheduleParams = tenantParams(tenantId);
            scheduleParams.put("productionBatchId", productionBatchId);
            scheduleParams.put("productionDt", nextProductionDt);
            scheduleParams.put("weighingDt", nextWeighingDt);
            scheduleParams.put("updatedBy", userId);
            batchDAO.updateBatchSchedule(scheduleParams);
        }
        List<ProductionBatchMaterialVO> currentMaterials = listBatchMaterials(tenantId, productionBatchId);
        Map<String, Object> deleteParams = tenantParams(tenantId);
        deleteParams.put("batchIds", java.util.Collections.singletonList(productionBatchId));
        batchDAO.deleteBatchMaterialsByBatchIds(deleteParams);
        List<ProductionBatchMaterialVO> recomputed = new ArrayList<ProductionBatchMaterialVO>();
        for (ProductionBatchMaterialVO row : currentMaterials) {
            ProductionBatchMaterialVO next = new ProductionBatchMaterialVO();
            next.setProductionBatchId(productionBatchId);
            next.setMaterialId(row.getMaterialId());
            next.setBomType(row.getBomType());
            next.setContentPercent(row.getContentPercent());
            next.setContentWeight(row.getContentWeight());
            next.setPlannedQty(scale(row.getContentWeight().multiply(payload.getBatchQty())));
            next.setUnit(row.getUnit());
            next.setInputOrder(row.getInputOrder());
            recomputed.add(next);
        }
        if (!recomputed.isEmpty()) {
            Map<String, Object> insertParams = tenantParams(tenantId);
            insertParams.put("rows", recomputed);
            insertParams.put("createdBy", userId);
            batchDAO.insertBatchMaterials(insertParams);
        }
        ProductionBatchVO updated = getBatch(tenantId, productionBatchId);
        // 업무 변경 이력(실패해도 예외를 던지지 않음). 같은 내용이면 서비스가 기록하지 않는다.
        changeHistory.recordUpdate(ChangeDoc.PRODUCTION_BATCH, tenantId, userId, productionBatchId,
                updated.getBatchNo(), existing, updated);
        return updated;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void cancelBatch(Long tenantId, String userId, Long productionBatchId) throws Exception {
        requirePrincipal(tenantId, userId);
        ProductionBatchVO existing = getBatch(tenantId, productionBatchId);
        if (!"Y".equals(existing.getUseAt())) {
            throw conflict("이미 취소된 배치입니다.");
        }
        Map<String, Object> params = tenantParams(tenantId);
        params.put("productionBatchId", productionBatchId);
        batchDAO.deleteLinksByBatchId(params);
        Map<String, Object> deleteMaterialParams = tenantParams(tenantId);
        deleteMaterialParams.put("batchIds", java.util.Collections.singletonList(productionBatchId));
        batchDAO.deleteBatchMaterialsByBatchIds(deleteMaterialParams);
        Map<String, Object> cancelParams = tenantParams(tenantId);
        cancelParams.put("productionBatchId", productionBatchId);
        cancelParams.put("updatedBy", userId);
        if (batchDAO.cancelBatch(cancelParams) != 1) {
            throw conflict("이미 취소된 배치입니다.");
        }
        // 업무 변경 이력(실패해도 예외를 던지지 않음)
        changeHistory.recordDelete(ChangeDoc.PRODUCTION_BATCH, tenantId, userId, productionBatchId,
                existing.getBatchNo(), existing);
    }

    @Override
    public List<ProductionBatchMaterialVO> listBatchMaterials(Long tenantId, Long productionBatchId)
            throws Exception {
        requireTenant(tenantId);
        Map<String, Object> params = tenantParams(tenantId);
        params.put("productionBatchId", productionBatchId);
        return batchDAO.selectBatchMaterials(params);
    }

    @Override
    public List<ProductionMaterialSummaryVO> listMaterialSummary(Long tenantId, LocalDate productionDt,
            LocalDate productionDtFrom, LocalDate productionDtTo) throws Exception {
        requireTenant(tenantId);
        if (productionDt == null && productionDtFrom == null && productionDtTo == null) {
            throw badRequest("생산일자를 입력해 주세요.");
        }
        Map<String, Object> params = tenantParams(tenantId);
        params.put("productionDt", productionDt);
        params.put("productionDtFrom", productionDtFrom);
        params.put("productionDtTo", productionDtTo);
        List<ProductionMaterialSummaryVO> summary = new ArrayList<ProductionMaterialSummaryVO>();
        for (ProductionBatchMaterialVO row : batchDAO.selectBatchMaterialsByProductionDt(params)) {
            ProductionMaterialSummaryVO item = new ProductionMaterialSummaryVO();
            item.setCategory("원자재");
            item.setSourceNo(row.getBatchNo());
            item.setSourceName(row.getGroupMaterialName());
            item.setMaterialId(row.getMaterialId());
            item.setMaterialCode(row.getMaterialCode());
            item.setMaterialName(row.getMaterialName());
            item.setMaterialSpec(row.getMaterialSpec());
            item.setUnit(row.getUnit());
            item.setPlannedQty(row.getPlannedQty());
            item.setRemark(row.getRemark());
            summary.add(item);
        }
        for (ProductionPackageMaterialVO row : packageDAO.selectPackageMaterialsByProductionDt(params)) {
            ProductionMaterialSummaryVO item = new ProductionMaterialSummaryVO();
            item.setCategory("부자재");
            item.setSourceNo(row.getPackageNo());
            item.setSourceName(row.getPackageMaterialName());
            item.setMaterialId(row.getMaterialId());
            item.setMaterialCode(row.getMaterialCode());
            item.setMaterialName(row.getMaterialName());
            item.setMaterialSpec(row.getMaterialSpec());
            item.setUnit(row.getUnit());
            item.setPlannedQty(row.getPlannedQty());
            item.setRemark(row.getRemark());
            summary.add(item);
        }
        return summary;
    }

    @Override
    public ProductionBatchPreviewResultVO previewBatches(Long tenantId, ProductionBatchPreviewRequestVO payload)
            throws Exception {
        requireTenant(tenantId);
        ProductionBatchPreviewResultVO result = new ProductionBatchPreviewResultVO();
        List<ProductionBatchPreviewRequestVO.RowRequest> rows = payload == null || payload.getRows() == null
                ? Collections.emptyList() : payload.getRows();
        if (rows.isEmpty()) {
            result.setGroups(new ArrayList<ProductionBatchPreviewResultVO.GroupPreview>());
            result.setMaterialSummary(new ArrayList<ProductionMaterialSummaryVO>());
            return result;
        }

        Set<Long> materialIds = new LinkedHashSet<Long>();
        for (ProductionBatchPreviewRequestVO.RowRequest row : rows) {
            if (row.getMaterialId() != null) materialIds.add(row.getMaterialId());
        }
        Map<String, Object> refParams = tenantParams(tenantId);
        refParams.put("materialIds", new ArrayList<Long>(materialIds));
        List<ProductionMaterialPreviewRefVO> refs = materialIds.isEmpty()
                ? Collections.<ProductionMaterialPreviewRefVO>emptyList()
                : packageDAO.selectMaterialPreviewRefs(refParams);
        Map<Long, ProductionMaterialPreviewRefVO> refById = new HashMap<Long, ProductionMaterialPreviewRefVO>();
        for (ProductionMaterialPreviewRefVO ref : refs) {
            refById.put(ref.getMaterialId(), ref);
        }

        Map<Long, List<ProductionBatchPreviewRequestVO.RowRequest>> byGroup =
                new LinkedHashMap<Long, List<ProductionBatchPreviewRequestVO.RowRequest>>();
        Map<Long, String> groupNameById = new HashMap<Long, String>();
        for (ProductionBatchPreviewRequestVO.RowRequest row : rows) {
            ProductionMaterialPreviewRefVO ref = refById.get(row.getMaterialId());
            if (ref == null) continue;
            List<ProductionBatchPreviewRequestVO.RowRequest> list = byGroup.get(ref.getGroupMaterialId());
            if (list == null) {
                list = new ArrayList<ProductionBatchPreviewRequestVO.RowRequest>();
                byGroup.put(ref.getGroupMaterialId(), list);
            }
            list.add(row);
            groupNameById.put(ref.getGroupMaterialId(), ref.getGroupMaterialName());
        }

        List<ProductionBatchPreviewResultVO.GroupPreview> groupPreviews =
                new ArrayList<ProductionBatchPreviewResultVO.GroupPreview>();
        List<ProductionMaterialSummaryVO> materialSummary = new ArrayList<ProductionMaterialSummaryVO>();

        for (Map.Entry<Long, List<ProductionBatchPreviewRequestVO.RowRequest>> entry : byGroup.entrySet()) {
            Long groupMaterialId = entry.getKey();
            List<ProductionBatchPreviewRequestVO.RowRequest> groupRows = entry.getValue();
            ProductionBatchPreviewResultVO.GroupPreview preview = new ProductionBatchPreviewResultVO.GroupPreview();
            preview.setGroupMaterialId(groupMaterialId);
            preview.setGroupMaterialName(groupNameById.get(groupMaterialId));
            preview.setPackageCount(groupRows.size());

            boolean blocked = false;
            String blockedReason = null;
            String groupUnit = null;
            boolean hasPlateQty = false;
            for (ProductionBatchPreviewRequestVO.RowRequest row : groupRows) {
                ProductionMaterialPreviewRefVO ref = refById.get(row.getMaterialId());
                if (groupUnit == null) groupUnit = ref.getGroupUnit();
                if (ref.getPlateQty() != null && ref.getPlateQty().signum() > 0) hasPlateQty = true;
            }
            String basis = resolveBasis(groupUnit, hasPlateQty);
            String qtyUnit = basisUnitLabel(basis, groupUnit);

            BigDecimal totalQtyExact = BigDecimal.ZERO;
            if ("PLATE".equals(basis)) {
                for (ProductionBatchPreviewRequestVO.RowRequest row : groupRows) {
                    ProductionMaterialPreviewRefVO ref = refById.get(row.getMaterialId());
                    if (ref.getPlateQty() == null || ref.getPlateQty().signum() <= 0) {
                        blocked = true;
                        blockedReason = "판당수량이 없는 품목이 있습니다(" + ref.getMaterialName() + ").";
                        break;
                    }
                    BigDecimal qty = row.getQtyEa() != null ? row.getQtyEa() : BigDecimal.ZERO;
                    totalQtyExact = totalQtyExact.add(qty.divide(ref.getPlateQty(), DIVIDE_SCALE, RoundingMode.HALF_UP));
                }
                totalQtyExact = blocked ? null : totalQtyExact.setScale(0, RoundingMode.CEILING);
            } else if ("WEIGHT".equals(basis)) {
                for (ProductionBatchPreviewRequestVO.RowRequest row : groupRows) {
                    ProductionMaterialPreviewRefVO ref = refById.get(row.getMaterialId());
                    if (ref.getMaterialWeight() == null || ref.getMaterialWeight().signum() <= 0) {
                        blocked = true;
                        blockedReason = "품목 중량이 없는 품목이 있습니다(" + ref.getMaterialName() + ").";
                        break;
                    }
                    BigDecimal qty = row.getQtyEa() != null ? row.getQtyEa() : BigDecimal.ZERO;
                    BigDecimal totalKg = qty.multiply(ref.getMaterialWeight());
                    BigDecimal converted = UNIT_G.equals(groupUnit) ? totalKg.multiply(new BigDecimal("1000")) : totalKg;
                    totalQtyExact = totalQtyExact.add(converted.setScale(DIVIDE_SCALE, RoundingMode.HALF_UP));
                }
                if (blocked) totalQtyExact = null;
            } else {
                for (ProductionBatchPreviewRequestVO.RowRequest row : groupRows) {
                    totalQtyExact = totalQtyExact.add(row.getQtyEa() != null ? row.getQtyEa() : BigDecimal.ZERO);
                }
            }
            BigDecimal totalQty = totalQtyExact;

            List<WorkStandardFormulaVO> formulaRows = Collections.emptyList();
            if (!blocked) {
                formulaRows = workStandardService.getLatestFormula(tenantId, groupMaterialId);
                if (formulaRows.isEmpty()) {
                    blocked = true;
                    blockedReason = "품군의 작업표준서(배합비)가 없습니다.";
                } else {
                    for (WorkStandardFormulaVO formula : formulaRows) {
                        if (formula.getContentWeight() == null) {
                            blocked = true;
                            blockedReason = "작업표준서에서 중량을 입력해 주세요(원료: " + formula.getMaterialName() + ").";
                            break;
                        }
                    }
                }
            }

            preview.setBlocked(blocked);
            preview.setBlockedReason(blockedReason);
            preview.setTotalQty(totalQty);
            preview.setQtyBasis(basis);
            preview.setQtyUnit(qtyUnit);
            groupPreviews.add(preview);

            if (!blocked) {
                for (WorkStandardFormulaVO formula : formulaRows) {
                    ProductionMaterialSummaryVO item = new ProductionMaterialSummaryVO();
                    item.setCategory("원자재");
                    item.setSourceNo("(미리보기)");
                    item.setSourceName(preview.getGroupMaterialName());
                    item.setMaterialId(formula.getMaterialId());
                    item.setMaterialCode(formula.getMaterialCode());
                    item.setMaterialName(formula.getMaterialName());
                    item.setMaterialSpec(formula.getMaterialSpec());
                    item.setUnit(formula.getUnit());
                    item.setPlannedQty(scale(formula.getContentWeight().multiply(totalQty)));
                    item.setRemark("");
                    materialSummary.add(item);
                }
            }
        }

        for (ProductionBatchPreviewRequestVO.RowRequest row : rows) {
            ProductionMaterialPreviewRefVO ref = refById.get(row.getMaterialId());
            if (ref == null || row.getQtyEa() == null) continue;
            List<WorkStandardSubMaterialVO> subRows = workStandardService.getLatestSubMaterial(tenantId,
                    row.getMaterialId());
            for (WorkStandardSubMaterialVO sub : subRows) {
                ProductionMaterialSummaryVO item = new ProductionMaterialSummaryVO();
                item.setCategory("부자재");
                item.setSourceNo("(미리보기)");
                item.setSourceName(ref.getMaterialName());
                item.setMaterialId(sub.getMaterialId());
                item.setMaterialCode(sub.getMaterialCode());
                item.setMaterialName(sub.getMaterialName());
                item.setUnit(sub.getUnit());
                item.setPlannedQty(scale(sub.getRequiredQty().multiply(row.getQtyEa())));
                item.setRemark("");
                materialSummary.add(item);
            }
        }

        result.setGroups(groupPreviews);
        result.setMaterialSummary(materialSummary);
        return result;
    }

    /**
     * 품군의 배합기준을 정한다. 1) unit이 PLATE면 판 기준. 2) unit이 PLATE가 아니어도 그 품군 소속 품목에
     * 판당수량이 설정돼 있으면(과도기 안전장치) 판 기준. 3) unit이 KG/G면 중량 기준. 4) 그 외(EA/SET 등)는 개수 기준.
     */
    private String resolveBasis(String groupUnit, boolean hasPlateQty) {
        if (UNIT_PLATE.equals(groupUnit) || hasPlateQty) {
            return "PLATE";
        }
        if (UNIT_KG.equals(groupUnit) || UNIT_G.equals(groupUnit)) {
            return "WEIGHT";
        }
        return "COUNT";
    }

    /** 배치 그리드에 보여줄 단위 라벨. 판 기준은 "판"으로 고정 표시하고, 그 외는 품군의 unit 코드를 그대로 쓴다. */
    private String basisUnitLabel(String basis, String groupUnit) {
        if ("PLATE".equals(basis)) {
            return "판";
        }
        return groupUnit != null ? groupUnit : "";
    }

    /**
     * 총수량을 배치수만큼 나눈다. 판/개수 기준은 정수 몫+나머지(마지막 배치)로, 중량 기준은 소수점 균등분배
     * (반올림 오차만 마지막 배치에 보정)로 나눈다.
     */
    private List<BigDecimal> distributeQty(BigDecimal totalQty, int batchCount, String basis) {
        List<BigDecimal> result = new ArrayList<BigDecimal>();
        if ("WEIGHT".equals(basis)) {
            BigDecimal each = scale(totalQty.divide(new BigDecimal(batchCount), 4, RoundingMode.DOWN));
            BigDecimal assigned = BigDecimal.ZERO;
            for (int seq = 1; seq <= batchCount; seq++) {
                if (seq == batchCount) {
                    result.add(scale(totalQty.subtract(assigned)));
                } else {
                    result.add(each);
                    assigned = assigned.add(each);
                }
            }
            return result;
        }
        BigDecimal rounded = "PLATE".equals(basis)
                ? totalQty.setScale(0, RoundingMode.CEILING)
                : totalQty.setScale(0, RoundingMode.DOWN);
        if (rounded.abs().compareTo(new BigDecimal(Integer.MAX_VALUE)) > 0) {
            throw badRequest("총 수량이 너무 커서 배치를 나눌 수 없습니다.");
        }
        int total = rounded.intValueExact();
        int quotient = total / batchCount;
        int remainder = total - quotient * batchCount;
        for (int seq = 1; seq <= batchCount; seq++) {
            int qty = quotient + (seq == batchCount ? remainder : 0);
            result.add(new BigDecimal(qty));
        }
        return result;
    }

    /** 테스트 전용 진입점. 운영 코드는 {@link #resolveBasis}를 직접 쓴다. */
    String resolveBasisForTest(String groupUnit, boolean hasPlateQty) {
        return resolveBasis(groupUnit, hasPlateQty);
    }

    /** 테스트 전용 진입점. 운영 코드는 {@link #distributeQty}를 직접 쓴다. */
    List<BigDecimal> distributeQtyForTest(BigDecimal totalQty, int batchCount, String basis) {
        return distributeQty(totalQty, batchCount, basis);
    }

    /** 테스트 전용 진입점. 운영 코드는 {@link #basisUnitLabel}을 직접 쓴다. */
    String basisUnitLabelForTest(String basis, String groupUnit) {
        return basisUnitLabel(basis, groupUnit);
    }

    private ProductionBatchVO getBatch(Long tenantId, Long productionBatchId) throws Exception {
        Map<String, Object> params = tenantParams(tenantId);
        params.put("productionBatchId", productionBatchId);
        ProductionBatchVO found = batchDAO.selectBatchById(params);
        if (found == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "배치(공정계획)를 찾을 수 없습니다.");
        }
        return found;
    }

    private BigDecimal scale(BigDecimal value) {
        return value.setScale(4, RoundingMode.HALF_UP);
    }

    private String generateNo(String key, String prefix, Long tenantId, LocalDate dt, String label) throws Exception {
        String dateKey = dt.toString().replace("-", "");
        Long sequence = idSequenceService.nextValue(key, tenantId.toString(), dateKey);
        if (sequence == null || sequence < 1L) {
            throw new IllegalStateException(label + "를 생성할 수 없습니다.");
        }
        String no = String.format(Locale.ROOT, "%s-%s-%04d", prefix, dateKey, sequence);
        if (no.length() > NO_MAX_LENGTH) {
            throw new IllegalStateException(label + "를 생성할 수 없습니다.");
        }
        return no;
    }

    private Map<String, Object> tenantParams(Long tenantId) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        return params;
    }

    private void requireTenant(Long tenantId) {
        if (tenantId == null || tenantId < 1L) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }

    private void requirePrincipal(Long tenantId, String userId) {
        requireTenant(tenantId);
        if (!StringUtils.hasText(userId)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
    }

    private static String normalize(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }

    private String normalizeFlag(String value, String fallback) {
        if (value == null) {
            return fallback != null ? fallback : "N";
        }
        String trimmed = value.trim().toUpperCase(Locale.ROOT);
        if (!"Y".equals(trimmed) && !"N".equals(trimmed)) {
            throw badRequest("Y 또는 N만 입력할 수 있습니다.");
        }
        return trimmed;
    }

    private ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
