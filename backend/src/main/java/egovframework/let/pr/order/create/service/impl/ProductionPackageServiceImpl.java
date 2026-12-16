package egovframework.let.pr.order.create.service.impl;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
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

import egovframework.let.co.master.workstandard.domain.model.WorkStandardHeaderVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardSearchCondition;
import egovframework.let.co.master.workstandard.service.WorkStandardService;
import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.pr.order.create.domain.model.ProductionMaterialRefVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageCreateRequestVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageCreateResultVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageMaterialVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageSaveRowVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageUpdateRequestVO;
import egovframework.let.pr.order.create.domain.model.ProductionPackageVO;
import egovframework.let.pr.order.create.domain.model.ProductionSalesOrderCandidateVO;
import egovframework.let.pr.order.create.domain.repository.ProductionPackageDAO;
import egovframework.let.pr.order.create.service.ProductionPackageService;
import egovframework.let.pr.order.batch.domain.model.ProductionBatchVO;
import egovframework.let.pr.order.batch.domain.repository.ProductionBatchDAO;

/**
 * 생산지시 포장계획 후보 조회, 채번(PP), 저장·수정·취소를 처리하는 서비스 구현 클래스.
 *
 * @author S-ERP
 * @since 2026.12.10
 * @version 1.0
 */
@Service("productionPackageService")
public class ProductionPackageServiceImpl extends EgovAbstractServiceImpl implements ProductionPackageService {

    private static final String SOURCE_SALES_ORDER = "SALES_ORDER";
    private static final String SOURCE_DIRECT = "DIRECT";
    private static final String PACKAGE_NO_GENERATOR_KEY = "PRODUCTION_PACKAGE_NO";
    private static final int NO_MAX_LENGTH = 30;
    private static final int MAX_ROWS = 200;
    private static final int REMARK_MAX_LENGTH = 500;
    private static final Set<String> ITEM_KINDS_FOR_DIRECT =
            Collections.unmodifiableSet(new HashSet<String>(java.util.Arrays.asList("child", "single")));

    private final ProductionPackageDAO packageDAO;
    private final ProductionBatchDAO batchDAO;
    private final WorkStandardService workStandardService;
    private final IdSequenceService idSequenceService;
    private final SystemChangeHistoryService changeHistory;

    public ProductionPackageServiceImpl(ProductionPackageDAO packageDAO, ProductionBatchDAO batchDAO,
            WorkStandardService workStandardService, IdSequenceService idSequenceService,
            SystemChangeHistoryService changeHistory) {
        this.packageDAO = packageDAO;
        this.batchDAO = batchDAO;
        this.workStandardService = workStandardService;
        this.idSequenceService = idSequenceService;
        this.changeHistory = changeHistory;
    }

    @Override
    public List<ProductionSalesOrderCandidateVO> listSalesOrderCandidates(Long tenantId, LocalDate orderDtFrom,
            LocalDate orderDtTo, String keyword) throws Exception {
        requireTenant(tenantId);
        if (orderDtFrom != null && orderDtTo != null && orderDtFrom.isAfter(orderDtTo)) {
            throw badRequest("수주일자 시작일은 종료일보다 늦을 수 없습니다.");
        }
        Map<String, Object> params = tenantParams(tenantId);
        params.put("orderDtFrom", orderDtFrom);
        params.put("orderDtTo", orderDtTo);
        params.put("keyword", normalize(keyword));
        return packageDAO.selectSalesOrderCandidates(params);
    }

    @Override
    public List<WorkStandardHeaderVO> listWorkStandardCandidates(Long tenantId, String keyword) throws Exception {
        requireTenant(tenantId);
        List<WorkStandardHeaderVO> merged = new ArrayList<WorkStandardHeaderVO>();
        for (String itemKind : ITEM_KINDS_FOR_DIRECT) {
            WorkStandardSearchCondition condition = new WorkStandardSearchCondition();
            condition.setTenantId(tenantId);
            condition.setItemKind(itemKind);
            condition.setLatestOnly(Boolean.TRUE);
            condition.setKeyword(normalize(keyword));
            merged.addAll(workStandardService.listWorkStandards(tenantId, condition));
        }
        merged.sort((a, b) -> {
            String nameA = a.getMaterialName() == null ? "" : a.getMaterialName();
            String nameB = b.getMaterialName() == null ? "" : b.getMaterialName();
            return nameA.compareTo(nameB);
        });
        return merged;
    }

    @Override
    public List<ProductionPackageVO> listPackages(Long tenantId, LocalDate productionDt, LocalDate productionDtFrom,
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
        return packageDAO.selectPackages(params);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ProductionPackageCreateResultVO createPackages(Long tenantId, String userId,
            ProductionPackageCreateRequestVO payload) throws Exception {
        requirePrincipal(tenantId, userId);
        if (payload == null || payload.getRows() == null || payload.getRows().isEmpty()) {
            throw badRequest("등록할 포장계획 행이 없습니다.");
        }
        if (payload.getRows().size() > MAX_ROWS) {
            throw badRequest("한 번에 등록할 수 있는 행은 " + MAX_ROWS + "건까지입니다.");
        }
        List<Long> createdIds = new ArrayList<Long>();
        List<Integer> overProduced = new ArrayList<Integer>();
        int lineNo = 0;
        for (ProductionPackageSaveRowVO row : payload.getRows()) {
            lineNo++;
            Long id = createOneRow(tenantId, userId, row);
            createdIds.add(id);
            if (SOURCE_SALES_ORDER.equals(normalize(row.getSourceType()))) {
                Map<String, Object> params = tenantParams(tenantId);
                params.put("salesOrderDetailId", row.getSalesOrderDetailId());
                ProductionSalesOrderCandidateVO after = packageDAO.selectSalesOrderCandidateByDetailId(params);
                if (after != null && after.getRemainQty() != null && after.getRemainQty().signum() < 0) {
                    overProduced.add(lineNo);
                }
            }
        }
        List<ProductionPackageVO> items = new ArrayList<ProductionPackageVO>();
        for (Long id : createdIds) {
            items.add(getPackage(tenantId, id));
        }
        for (ProductionPackageVO created : items) {
            final ProductionPackageVO snapshot = created;
            changeHistory.recordCreateWithSnapshot(ChangeDoc.PRODUCTION_PACKAGE, tenantId, userId,
                    snapshot.getProductionPackageId(), snapshot.getPackageNo(), () -> snapshot);
        }
        ProductionPackageCreateResultVO result = new ProductionPackageCreateResultVO();
        result.setItems(items);
        result.setOverProducedLineNos(overProduced);
        return result;
    }

    private Long createOneRow(Long tenantId, String userId, ProductionPackageSaveRowVO row) throws Exception {
        String sourceType = normalize(row.getSourceType());
        if (!SOURCE_SALES_ORDER.equals(sourceType) && !SOURCE_DIRECT.equals(sourceType)) {
            throw badRequest("포장계획 출처가 올바르지 않습니다.");
        }
        if (row.getProductionDt() == null) {
            throw badRequest("생산일자를 입력해 주세요.");
        }
        if (row.getQtyEa() == null || row.getQtyEa().signum() <= 0) {
            throw badRequest("생산량(EA)은 0보다 커야 합니다.");
        }
        String remark = normalize(row.getRemark());
        if (remark != null && remark.length() > REMARK_MAX_LENGTH) {
            throw badRequest("비고는 " + REMARK_MAX_LENGTH + "자 이내로 입력해 주세요.");
        }
        Long materialId;
        Long salesOrderId = null;
        Long salesOrderDetailId = null;
        Long customerId = null;
        if (SOURCE_SALES_ORDER.equals(sourceType)) {
            if (row.getSalesOrderDetailId() == null) {
                throw badRequest("수주 상세를 선택해 주세요.");
            }
            Map<String, Object> params = tenantParams(tenantId);
            params.put("salesOrderDetailId", row.getSalesOrderDetailId());
            ProductionSalesOrderCandidateVO candidate = packageDAO.selectSalesOrderCandidateByDetailId(params);
            if (candidate == null) {
                throw badRequest("선택한 수주 상세를 찾을 수 없습니다.");
            }
            materialId = candidate.getMaterialId();
            salesOrderId = candidate.getSalesOrderId();
            salesOrderDetailId = candidate.getSalesOrderDetailId();
            customerId = candidate.getCustomerId();
        } else {
            if (row.getMaterialId() == null || row.getMaterialId() < 1L) {
                throw badRequest("품목을 선택해 주세요.");
            }
            materialId = row.getMaterialId();
        }
        Map<String, Object> materialParams = tenantParams(tenantId);
        materialParams.put("materialId", materialId);
        ProductionMaterialRefVO material = packageDAO.selectMaterialRef(materialParams);
        if (material == null || !"N".equals(material.getDeleteStatus()) || !"Y".equals(material.getUseAt())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "품목을 찾을 수 없습니다.");
        }

        Map<String, Object> params = tenantParams(tenantId);
        params.put("packageNo", generateNo(PACKAGE_NO_GENERATOR_KEY, "PP", tenantId, row.getProductionDt(), "포장계획 문서번호"));
        params.put("productionDt", row.getProductionDt());
        params.put("materialId", materialId);
        // 단일품목(품군 없이 자체 BOM을 갖는 품목)은 자기 자신을 품군으로 취급해 공정계획 생성을 할 수 있게 한다.
        params.put("groupMaterialId", material.getParentMaterialId() != null ? material.getParentMaterialId() : materialId);
        params.put("sourceType", sourceType);
        params.put("salesOrderId", salesOrderId);
        params.put("salesOrderDetailId", salesOrderDetailId);
        params.put("customerId", customerId);
        params.put("qtyEa", row.getQtyEa());
        params.put("deliveryDt", row.getDeliveryDt());
        params.put("remark", remark);
        params.put("createdBy", userId);
        Long id = packageDAO.insertPackage(params);
        if (id == null || id < 1L) {
            throw new IllegalStateException("포장계획 저장에 실패했습니다.");
        }
        return id;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ProductionPackageVO updatePackage(Long tenantId, String userId, Long productionPackageId,
            ProductionPackageUpdateRequestVO payload) throws Exception {
        requirePrincipal(tenantId, userId);
        ProductionPackageVO existing = getPackage(tenantId, productionPackageId);
        if (!"Y".equals(existing.getUseAt())) {
            throw conflict("취소된 포장계획은 수정할 수 없습니다.");
        }
        if (payload == null || payload.getQtyEa() == null || payload.getQtyEa().signum() <= 0) {
            throw badRequest("생산량(EA)은 0보다 커야 합니다.");
        }
        String remark = normalize(payload.getRemark());
        if (remark != null && remark.length() > REMARK_MAX_LENGTH) {
            throw badRequest("비고는 " + REMARK_MAX_LENGTH + "자 이내로 입력해 주세요.");
        }
        boolean qtyOrDeliveryChanged = isChanged(existing.getQtyEa(), payload.getQtyEa())
                || !java.util.Objects.equals(existing.getDeliveryDt(), payload.getDeliveryDt());
        if (qtyOrDeliveryChanged && existing.getBatchCount() != null && existing.getBatchCount() > 0) {
            throw conflict("이미 공정계획(배치)에 연결된 포장계획은 수량·납기일을 바꿀 수 없습니다. 비고·취소·외주발주는 수정할 수 있습니다.");
        }
        boolean productionDtChanged = payload.getProductionDt() != null
                && !payload.getProductionDt().equals(existing.getProductionDt());
        Map<String, Object> params = tenantParams(tenantId);
        params.put("productionPackageId", productionPackageId);
        params.put("qtyEa", payload.getQtyEa());
        params.put("deliveryDt", payload.getDeliveryDt());
        params.put("remark", remark);
        params.put("cancelAt", normalizeFlag(payload.getCancelAt(), existing.getCancelAt()));
        params.put("outsourcedAt", normalizeFlag(payload.getOutsourcedAt(), existing.getOutsourcedAt()));
        params.put("updatedBy", userId);
        if (packageDAO.updatePackage(params) != 1) {
            throw conflict("포장계획이 동시에 변경되었습니다. 다시 조회해 주세요.");
        }
        if (productionDtChanged) {
            applyPackageProductionDtChange(tenantId, userId, existing, payload.getProductionDt(), payload.getApplyScope());
        }
        ProductionPackageVO updated = getPackage(tenantId, productionPackageId);
        // 업무 변경 이력(실패해도 예외를 던지지 않음). 같은 내용이면 서비스가 기록하지 않는다.
        changeHistory.recordUpdate(ChangeDoc.PRODUCTION_PACKAGE, tenantId, userId, productionPackageId,
                updated.getPackageNo(), existing, updated);
        return updated;
    }

    /**
     * 포장계획의 생산일자(포장일자)를 바꾼다. 배치가 없으면 자유롭게 바꾸고, 배치가 있으면 배합일자보다 이전으로는 바꿀 수 없으며
     * applyScope로 "이 포장계획만"(PACKAGE_ONLY) 또는 "배치·같은 배치의 다른 포장계획까지 함께"(CASCADE)를 선택해야 한다.
     */
    private void applyPackageProductionDtChange(Long tenantId, String userId, ProductionPackageVO existing,
            LocalDate targetProductionDt, String applyScope) throws Exception {
        if (existing.getBatchCount() == null || existing.getBatchCount() == 0) {
            Map<String, Object> soloParams = tenantParams(tenantId);
            soloParams.put("productionPackageIds", Collections.singletonList(existing.getProductionPackageId()));
            soloParams.put("productionDt", targetProductionDt);
            soloParams.put("updatedBy", userId);
            packageDAO.updatePackagesProductionDt(soloParams);
            return;
        }
        if (!"PACKAGE_ONLY".equals(applyScope) && !"CASCADE".equals(applyScope)) {
            throw badRequest("배치가 연결된 포장계획의 생산일자를 바꾸려면 적용 범위(이 포장계획만/배치까지 함께)를 선택해야 합니다.");
        }
        Map<String, Object> linkParams = tenantParams(tenantId);
        linkParams.put("packageIds", Collections.singletonList(existing.getProductionPackageId()));
        List<Long> batchIds = batchDAO.selectBatchIdsLinkedToPackages(linkParams);
        if (batchIds.isEmpty()) {
            throw conflict("연결된 배합계획을 찾을 수 없습니다. 다시 조회해 주세요.");
        }
        Long batchId = batchIds.get(0);
        Map<String, Object> batchParams = tenantParams(tenantId);
        batchParams.put("productionBatchId", batchId);
        ProductionBatchVO batch = batchDAO.selectBatchById(batchParams);
        if (batch == null) {
            throw conflict("연결된 배합계획을 찾을 수 없습니다. 다시 조회해 주세요.");
        }
        if (targetProductionDt.isBefore(batch.getProductionDt())) {
            throw badRequest("배합일자(" + batch.getProductionDt() + ")보다 이전으로는 생산일자를 바꿀 수 없습니다.");
        }
        if ("PACKAGE_ONLY".equals(applyScope)) {
            Map<String, Object> soloParams = tenantParams(tenantId);
            soloParams.put("productionPackageIds", Collections.singletonList(existing.getProductionPackageId()));
            soloParams.put("productionDt", targetProductionDt);
            soloParams.put("updatedBy", userId);
            packageDAO.updatePackagesProductionDt(soloParams);
            return;
        }
        // CASCADE: 배치의 배합일자와, 그 배치에 묶인 모든 포장계획의 생산일자를 전부 같은 날짜로 함께 바꾼다.
        Map<String, Object> siblingParams = tenantParams(tenantId);
        siblingParams.put("productionBatchId", batchId);
        List<ProductionPackageVO> siblings = packageDAO.selectPackagesByBatchId(siblingParams);
        List<Long> siblingIds = new ArrayList<Long>();
        for (ProductionPackageVO sibling : siblings) {
            siblingIds.add(sibling.getProductionPackageId());
        }
        if (!siblingIds.contains(existing.getProductionPackageId())) {
            siblingIds.add(existing.getProductionPackageId());
        }
        Map<String, Object> bulkParams = tenantParams(tenantId);
        bulkParams.put("productionPackageIds", siblingIds);
        bulkParams.put("productionDt", targetProductionDt);
        bulkParams.put("updatedBy", userId);
        packageDAO.updatePackagesProductionDt(bulkParams);
        Map<String, Object> scheduleParams = tenantParams(tenantId);
        scheduleParams.put("productionBatchId", batchId);
        scheduleParams.put("productionDt", targetProductionDt);
        scheduleParams.put("weighingDt", batch.getWeighingDt());
        scheduleParams.put("updatedBy", userId);
        batchDAO.updateBatchSchedule(scheduleParams);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void cancelPackage(Long tenantId, String userId, Long productionPackageId) throws Exception {
        requirePrincipal(tenantId, userId);
        ProductionPackageVO existing = getPackage(tenantId, productionPackageId);
        if (!"Y".equals(existing.getUseAt())) {
            throw conflict("이미 취소된 포장계획입니다.");
        }
        if (existing.getBatchCount() != null && existing.getBatchCount() > 0) {
            throw conflict("공정계획(배치)에 연결된 포장계획은 취소할 수 없습니다. 공정계획에서 먼저 연결을 해제해 주세요.");
        }
        Map<String, Object> params = tenantParams(tenantId);
        params.put("productionPackageId", productionPackageId);
        params.put("updatedBy", userId);
        if (packageDAO.cancelPackage(params) != 1) {
            throw conflict("이미 취소된 포장계획입니다.");
        }
        // 업무 변경 이력(실패해도 예외를 던지지 않음)
        changeHistory.recordDelete(ChangeDoc.PRODUCTION_PACKAGE, tenantId, userId, productionPackageId,
                existing.getPackageNo(), existing);
    }

    @Override
    public List<ProductionPackageMaterialVO> listPackageMaterials(Long tenantId, Long productionPackageId)
            throws Exception {
        requireTenant(tenantId);
        Map<String, Object> params = tenantParams(tenantId);
        params.put("productionPackageId", productionPackageId);
        return packageDAO.selectPackageMaterials(params);
    }

    private ProductionPackageVO getPackage(Long tenantId, Long productionPackageId) throws Exception {
        Map<String, Object> params = tenantParams(tenantId);
        params.put("productionPackageId", productionPackageId);
        ProductionPackageVO found = packageDAO.selectPackageById(params);
        if (found == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "포장계획을 찾을 수 없습니다.");
        }
        return found;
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

    private static boolean isChanged(java.math.BigDecimal before, java.math.BigDecimal after) {
        if (before == null || after == null) {
            return before != after;
        }
        return before.compareTo(after) != 0;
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
