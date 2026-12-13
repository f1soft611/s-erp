package egovframework.let.co.master.workstandard.service.impl;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.DecimalColumnContract;
import egovframework.com.cmm.DecimalPolicy;
import egovframework.let.co.master.material.domain.model.MaterialInfoVO;
import egovframework.let.co.master.material.domain.repository.MaterialInfoDAO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardAggregateVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardChangeTypeVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardDetailBatchVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardFormulaVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardGroupSourceVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardHeaderVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardKey;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardProcessInputBatchVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardProcessInputVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardProcessOptionVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardProcessVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardReferenceCondition;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardRequestVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardSearchCondition;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardSetProductVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardSubMaterialVO;
import egovframework.let.co.master.workstandard.domain.repository.WorkStandardDAO;
import egovframework.let.co.master.workstandard.service.WorkStandardService;
import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.policies.service.SystemPolicyService;

@Service("workStandardService")
public class WorkStandardServiceImpl extends EgovAbstractServiceImpl implements WorkStandardService {
    private static final String CHANGE_TYPE_GROUP = "WORK_STANDARD_CHANGE_TYPE";
    private static final String BOM_TYPE_GROUP = "WORK_STANDARD_BOM_TYPE";
    private static final String SET_MATERIAL_DIVISION = "SET";
    private static final String SET_PRODUCT_DIVISION_MESSAGE = "셋트제품은 품목구분이 셋트인 품목에서만 입력할 수 있습니다.";
    private static final String BOM_TYPE_PURCHASE = "PURCHASE";
    private static final String BOM_TYPE_SEMI = "SEMI";
    private static final String BOM_TYPE_MESSAGE = "배합비 BOM구분을 확인해 주세요.";
    private static final String CIRCULAR_SEMI_MESSAGE = "순환 참조되는 반제품은 배합비에 추가할 수 없습니다.";
    private static final String WORK_STANDARD_NO_GENERATOR = "WORK_STANDARD_NO";
    private static final int MANAGEMENT_NO_MAX_LENGTH = 100;
    private static final String MANAGEMENT_NO_CONSTRAINT = "uq_co_work_standard_hd_tenant_management_no";
    private static final String DUPLICATE_MANAGEMENT_NO_MESSAGE = "이미 사용 중인 관리번호입니다.";
    private static final String DUPLICATE_MATERIAL_MESSAGE = "이미 해당 품목의 작업표준서가 등록되어 있습니다.";
    private static final String NEW_CHANGE_TYPE = "NEW";
    private static final int CHANGE_REASON_MAX_LENGTH = 500;
    private static final String STALE_MESSAGE = "작업표준서가 다른 사용자에 의해 변경되었습니다. 다시 조회해 주세요.";
    private static final String NOT_LATEST_REVISION_MESSAGE = "최신 버전에서만 버전 갱신할 수 있습니다. 다시 조회해 주세요.";
    private static final String VERSION_UPDATE_REQUIRED_MESSAGE =
            "공정절차 또는 배합비 변경은 버전 갱신으로 저장해 주세요.";
    private static final int INPUT_ORDER_MAX_LENGTH = 100;
    private static final String INPUT_ORDER_FORBIDDEN_MESSAGE = "배합비 투입순서에는 '>' 또는 ','를 사용할 수 없습니다.";
    private static final String INPUT_ORDER_LENGTH_MESSAGE =
            "배합비 투입순서는 " + INPUT_ORDER_MAX_LENGTH + "자 이하여야 합니다.";
    private static final String UNKNOWN_INPUT_FORMULA_MESSAGE = "공정 투입원료는 배합비 항목에서 선택해 주세요.";
    private static final String DUPLICATE_INPUT_FORMULA_MESSAGE = "한 배합비 항목은 하나의 공정에만 투입할 수 있습니다.";
    private static final String DUPLICATE_INPUT_IN_ROW_MESSAGE = "한 공정에 같은 배합비 항목을 중복해서 선택할 수 없습니다.";
    private static final String MISSING_INPUT_KEYS_MESSAGE =
            "공정 투입원료 정보가 누락되었습니다. 화면을 새로고침한 뒤 다시 저장해 주세요.";
    private static final String DUPLICATE_CLIENT_KEY_MESSAGE = "배합비 항목 키가 중복되었습니다.";
    private static final String INPUT_MATERIALS_SEPARATOR = " > ";

    private final WorkStandardDAO workStandardDAO;
    private final MaterialInfoDAO materialInfoDAO;
    private final SystemChangeHistoryService changeHistory;
    private final IdSequenceService idSequenceService;
    private final SystemPolicyService systemPolicyService;

    public WorkStandardServiceImpl(
            WorkStandardDAO workStandardDAO,
            MaterialInfoDAO materialInfoDAO,
            SystemChangeHistoryService changeHistory,
            IdSequenceService idSequenceService,
            SystemPolicyService systemPolicyService) {
        this.workStandardDAO = workStandardDAO;
        this.materialInfoDAO = materialInfoDAO;
        this.changeHistory = changeHistory;
        this.idSequenceService = idSequenceService;
        this.systemPolicyService = systemPolicyService;
    }

    @Override
    public List<WorkStandardHeaderVO> listWorkStandards(
            Long tenantId, WorkStandardSearchCondition condition) throws Exception {
        requireTenant(tenantId);
        WorkStandardSearchCondition scoped = new WorkStandardSearchCondition();
        scoped.setTenantId(tenantId);
        if (condition != null) {
            scoped.setKeyword(condition.getKeyword());
            scoped.setIngredientName(condition.getIngredientName());
            scoped.setChangeType(condition.getChangeType());
            scoped.setItemKind(condition.getItemKind());
            scoped.setPeriodFrom(condition.getPeriodFrom());
            scoped.setPeriodTo(condition.getPeriodTo());
            scoped.setLatestOnly(condition.getLatestOnly());
        }
        List<WorkStandardHeaderVO> rows = workStandardDAO.selectWorkStandardList(scoped);
        return rows == null ? Collections.<WorkStandardHeaderVO>emptyList() : rows;
    }

    @Override
    public WorkStandardAggregateVO getWorkStandard(Long tenantId, Long workStandardId) throws Exception {
        requireTenant(tenantId);
        requireDocumentId(workStandardId);
        return loadAggregate(tenantId, workStandardId);
    }

    @Override
    public List<WorkStandardProcessOptionVO> listProcessOptions(Long tenantId) throws Exception {
        requireTenant(tenantId);
        List<WorkStandardProcessOptionVO> options = workStandardDAO.selectProcessOptions(tenantId);
        return options == null ? Collections.<WorkStandardProcessOptionVO>emptyList() : options;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public WorkStandardAggregateVO createWorkStandard(
            Long tenantId, Long actorId, WorkStandardRequestVO request) throws Exception {
        requireIdentity(tenantId, actorId);
        validateHeaderRequest(request, false);

        WorkStandardReferenceCondition materialCondition = reference(tenantId, request.getMaterialId());
        if (workStandardDAO.selectWorkStandardHeaderByMaterialId(materialCondition) != null) {
            throw conflict("이미 해당 품목의 작업표준서가 등록되어 있습니다.");
        }

        MaterialInfoVO material = requireActiveMaterial(tenantId, request.getMaterialId());
        ItemHierarchy hierarchy = resolveHierarchy(tenantId, material);
        validateRequest(tenantId, request, hierarchy.itemKind, material.getMaterialDivisionCode());
        if (request.getChangeTypeCodes() != null) {
            normalizeChangeTypeCodes(tenantId, request.getChangeTypeCodes(), false);
        }
        validateDetailIds(request, null);

        WorkStandardHeaderVO header = createHeader(
                tenantId, actorId, request, hierarchy, generateWorkStandardNo(tenantId));
        Long workStandardId;
        try {
            workStandardId = workStandardDAO.insertWorkStandardHeader(header);
        } catch (DuplicateKeyException ex) {
            throw duplicateConflict(ex);
        }
        if (workStandardId == null) {
            throw new IllegalStateException("작업표준서 등록 결과를 확인할 수 없습니다.");
        }
        writeDetails(tenantId, actorId, workStandardId, request, hierarchy.itemKind, null);
        writeChangeTypeRows(tenantId, actorId, workStandardId,
                Collections.singletonList(NEW_CHANGE_TYPE));
        WorkStandardAggregateVO created = loadAggregate(tenantId, workStandardId);
        changeHistory.recordCreate(ChangeDoc.WORK_STANDARD, tenantId, historyActor(tenantId, actorId),
                workStandardId, created.getHeader().getWorkStandardNo(), created);
        return created;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public WorkStandardAggregateVO updateWorkStandard(
            Long tenantId, Long actorId, Long workStandardId, WorkStandardRequestVO request) throws Exception {
        requireIdentity(tenantId, actorId);
        requireDocumentId(workStandardId);
        if (request == null) {
            throw new IllegalArgumentException("저장 요청이 비어 있습니다.");
        }
        List<String> changeTypeCodes = null;
        if (request.getChangeTypeCodes() != null) {
            changeTypeCodes = normalizeChangeTypeCodes(tenantId, request.getChangeTypeCodes(), false);
            if (changeTypeCodes.isEmpty()) {
                throw new IllegalArgumentException("변경구분은 하나 이상 선택해 주세요.");
            }
            request.setChangeTypeCodes(changeTypeCodes);
            request.setChangeType(changeTypeCodes.get(0));
        }
        validateHeaderRequest(request, true);

        WorkStandardKey key = new WorkStandardKey(tenantId, workStandardId);
        WorkStandardHeaderVO existing = workStandardDAO.selectWorkStandardHeaderForUpdate(key);
        if (existing == null) {
            throw notFound();
        }
        if (existing.getUpdatedAt() == null
                || !existing.getUpdatedAt().equals(request.getExpectedUpdatedAt())) {
            throw conflict("작업표준서가 다른 사용자에 의해 변경되었습니다. 다시 조회해 주세요.");
        }
        if (!existing.getMaterialId().equals(request.getMaterialId())) {
            throw new IllegalArgumentException("수정 시 품목은 변경할 수 없습니다.");
        }

        MaterialInfoVO existingMaterial = requireActiveMaterial(tenantId, existing.getMaterialId());
        validateRequest(tenantId, request, existing.getItemKind(), existingMaterial.getMaterialDivisionCode());
        WorkStandardAggregateVO before = loadAggregate(tenantId, workStandardId);
        validateDetailIds(request, before);
        requireInputKeysForLinkedRows(request, before);
        requireVersionUpdateWhenProcessOrFormulaChanged(request, before);
        WorkStandardHeaderVO header = updateHeader(tenantId, actorId, workStandardId, request, existing);
        int updatedRows;
        try {
            updatedRows = workStandardDAO.updateWorkStandardHeader(header);
        } catch (DuplicateKeyException ex) {
            throw duplicateConflict(ex);
        }
        if (updatedRows == 0) {
            throw conflict("작업표준서가 다른 사용자에 의해 변경되었습니다. 다시 조회해 주세요.");
        }
        writeDetails(tenantId, actorId, workStandardId, request, existing.getItemKind(), before);
        if (changeTypeCodes != null) {
            workStandardDAO.deleteWorkStandardChangeTypeRows(key);
            writeChangeTypeRows(tenantId, actorId, workStandardId, changeTypeCodes);
        }
        WorkStandardAggregateVO updated = loadAggregate(tenantId, workStandardId);
        changeHistory.recordUpdate(ChangeDoc.WORK_STANDARD, tenantId, historyActor(tenantId, actorId),
                workStandardId, updated.getHeader().getWorkStandardNo(), before, updated);
        return updated;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public WorkStandardAggregateVO reviseWorkStandard(
            Long tenantId, Long actorId, Long baseWorkStandardId, WorkStandardRequestVO request) throws Exception {
        requireIdentity(tenantId, actorId);
        requireDocumentId(baseWorkStandardId);
        if (request == null) {
            validateHeaderRequest(request, true);
        }
        List<String> changeTypeCodes = normalizeChangeTypeCodes(
                tenantId, request.getChangeTypeCodes(), true);
        request.setChangeTypeCodes(changeTypeCodes);
        request.setChangeType(changeTypeCodes.get(0));
        validateHeaderRequest(request, true);
        String changeReason = request.getChangeReason() == null ? "" : request.getChangeReason().trim();
        if (changeReason.length() > CHANGE_REASON_MAX_LENGTH) {
            throw new IllegalArgumentException("변경사유는 " + CHANGE_REASON_MAX_LENGTH + "자 이하여야 합니다.");
        }

        WorkStandardKey baseKey = new WorkStandardKey(tenantId, baseWorkStandardId);
        WorkStandardHeaderVO base = workStandardDAO.selectWorkStandardHeaderForUpdate(baseKey);
        if (base == null) {
            throw notFound();
        }
        if (base.getUpdatedAt() == null || !base.getUpdatedAt().equals(request.getExpectedUpdatedAt())) {
            throw conflict(STALE_MESSAGE);
        }
        if (!base.getMaterialId().equals(request.getMaterialId())) {
            throw new IllegalArgumentException("버전 갱신 시 품목은 변경할 수 없습니다.");
        }
        WorkStandardHeaderVO latest = workStandardDAO.selectWorkStandardHeaderByMaterialId(
                reference(tenantId, base.getMaterialId()));
        if (latest == null || !baseWorkStandardId.equals(latest.getWorkStandardId())) {
            throw conflict(NOT_LATEST_REVISION_MESSAGE);
        }
        if (base.getApplyStartDt() != null && !request.getApplyStartDt().isAfter(base.getApplyStartDt())) {
            throw new IllegalArgumentException("새 버전의 적용시작일은 이전 버전의 적용시작일("
                    + base.getApplyStartDt() + ")보다 이후여야 합니다.");
        }

        MaterialInfoVO baseMaterial = requireActiveMaterial(tenantId, base.getMaterialId());
        validateRequest(tenantId, request, base.getItemKind(), baseMaterial.getMaterialDivisionCode());
        WorkStandardAggregateVO baseBefore = loadAggregate(tenantId, baseWorkStandardId);
        validateDetailIds(request, baseBefore);
        clearDetailIds(request);

        boolean closePrevious = base.getApplyEndDt() == null
                || !base.getApplyEndDt().isBefore(request.getApplyStartDt());
        if (closePrevious) {
            WorkStandardHeaderVO closing = new WorkStandardHeaderVO();
            closing.setTenantId(tenantId);
            closing.setWorkStandardId(baseWorkStandardId);
            closing.setActorId(actorId);
            closing.setApplyEndDt(request.getApplyStartDt().minusDays(1));
            if (workStandardDAO.updatePreviousRevisionEndDate(closing) == 0) {
                throw conflict(STALE_MESSAGE);
            }
        }

        WorkStandardHeaderVO header = createHeader(tenantId, actorId, request, new ItemHierarchy(
                base.getItemKind(), base.getGroupMaterialId(), base.getGroupRevision()),
                generateWorkStandardNo(tenantId));
        header.setMaterialId(base.getMaterialId());
        header.setRevision((short) (base.getRevision() + 1));
        header.setChangeReason(changeReason);
        Long revisedId;
        try {
            revisedId = workStandardDAO.insertWorkStandardHeader(header);
        } catch (DuplicateKeyException ex) {
            throw revisionDuplicateConflict(ex);
        }
        if (revisedId == null) {
            throw new IllegalStateException("작업표준서 버전 갱신 결과를 확인할 수 없습니다.");
        }
        writeDetails(tenantId, actorId, revisedId, request, base.getItemKind(), null);
        writeChangeTypeRows(tenantId, actorId, revisedId, changeTypeCodes);
        WorkStandardAggregateVO revised = loadAggregate(tenantId, revisedId);
        changeHistory.recordCreate(ChangeDoc.WORK_STANDARD, tenantId, historyActor(tenantId, actorId),
                revisedId, revised.getHeader().getWorkStandardNo(), revised);
        if (closePrevious) {
            WorkStandardAggregateVO baseAfter = loadAggregate(tenantId, baseWorkStandardId);
            changeHistory.recordUpdate(ChangeDoc.WORK_STANDARD, tenantId, historyActor(tenantId, actorId),
                    baseWorkStandardId, base.getWorkStandardNo(), baseBefore, baseAfter);
        }
        return revised;
    }

    private void clearDetailIds(WorkStandardRequestVO request) {
        for (WorkStandardRequestVO.ProcessRow row : request.getProcessRows()) {
            row.setProcessDetailId(null);
        }
        for (WorkStandardRequestVO.FormulaRow row : request.getFormulaRows()) {
            row.setFormulaDetailId(null);
        }
        for (WorkStandardRequestVO.SubMaterialRow row : request.getSubMaterialRows()) {
            row.setSubMaterialDetailId(null);
        }
        for (WorkStandardRequestVO.SetProductRow row : request.getSetProductRows()) {
            row.setSetProductDetailId(null);
        }
    }

    @Override
    public List<WorkStandardFormulaVO> getLatestFormula(Long tenantId, Long materialId) throws Exception {
        if (materialId == null || materialId <= 0) {
            throw new IllegalArgumentException("품목은 필수입니다.");
        }
        WorkStandardHeaderVO latest = workStandardDAO.selectWorkStandardHeaderByMaterialId(
                reference(tenantId, materialId));
        if (latest == null) {
            return Collections.emptyList();
        }
        return emptyIfNull(workStandardDAO.selectFormulaRows(new WorkStandardKey(tenantId, latest.getWorkStandardId())));
    }

    /** 품목(완제품/품규)의 최신 리비전 작업표준서 포장재(읽기 전용, 생산지시 포장재 소요량 계산용). 작업표준서가 없으면 빈 목록. */
    @Override
    public List<WorkStandardSubMaterialVO> getLatestSubMaterial(Long tenantId, Long materialId) throws Exception {
        if (materialId == null || materialId <= 0) {
            throw new IllegalArgumentException("품목은 필수입니다.");
        }
        WorkStandardHeaderVO latest = workStandardDAO.selectWorkStandardHeaderByMaterialId(
                reference(tenantId, materialId));
        if (latest == null) {
            return Collections.emptyList();
        }
        return emptyIfNull(
                workStandardDAO.selectSubMaterialRows(new WorkStandardKey(tenantId, latest.getWorkStandardId())));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void deleteWorkStandard(Long tenantId, Long actorId, Long workStandardId) throws Exception {
        requireIdentity(tenantId, actorId);
        requireDocumentId(workStandardId);
        WorkStandardKey key = new WorkStandardKey(tenantId, workStandardId);
        WorkStandardHeaderVO existing = workStandardDAO.selectWorkStandardHeaderForUpdate(key);
        if (existing == null) {
            throw notFound();
        }
        if (isGroupSource(tenantId, workStandardId, existing.getMaterialId())) {
            throw conflict("품규 작업표준서가 참조 중인 품군 작업표준서는 삭제할 수 없습니다.");
        }

        WorkStandardAggregateVO before = loadAggregate(tenantId, workStandardId);
        workStandardDAO.deleteProcessInputs(key);
        workStandardDAO.deleteProcessRows(key);
        workStandardDAO.deleteFormulaRows(key);
        workStandardDAO.deleteSubMaterialRows(key);
        workStandardDAO.deleteSetProductRows(key);
        workStandardDAO.deleteWorkStandardChangeTypeRows(key);
        if (workStandardDAO.deleteWorkStandardHeader(key) == 0) {
            throw notFound();
        }
        changeHistory.recordDelete(ChangeDoc.WORK_STANDARD, tenantId, historyActor(tenantId, actorId),
                workStandardId, existing.getWorkStandardNo(), before);
    }

    private boolean isGroupSource(Long tenantId, Long workStandardId, Long materialId) throws Exception {
        WorkStandardSearchCondition condition = new WorkStandardSearchCondition();
        condition.setTenantId(tenantId);
        List<WorkStandardHeaderVO> documents = workStandardDAO.selectWorkStandardList(condition);
        if (documents == null) {
            return false;
        }
        for (WorkStandardHeaderVO document : documents) {
            if (!workStandardId.equals(document.getWorkStandardId())
                    && materialId.equals(document.getGroupMaterialId())) {
                return true;
            }
        }
        return false;
    }

    private WorkStandardAggregateVO loadAggregate(Long tenantId, Long workStandardId) throws Exception {
        WorkStandardKey key = new WorkStandardKey(tenantId, workStandardId);
        WorkStandardHeaderVO header = workStandardDAO.selectWorkStandardHeaderById(key);
        if (header == null) {
            throw notFound();
        }
        WorkStandardAggregateVO aggregate = new WorkStandardAggregateVO();
        aggregate.setHeader(header);
        List<String> changeTypeCodes = emptyIfNull(workStandardDAO.selectWorkStandardChangeTypeCodes(key));
        aggregate.setChangeTypeCodes(changeTypeCodes);
        header.setChangeTypeCodes(changeTypeCodes);
        List<WorkStandardProcessVO> processRows = emptyIfNull(workStandardDAO.selectProcessRows(key));
        List<WorkStandardFormulaVO> formulaRows = emptyIfNull(workStandardDAO.selectFormulaRows(key));
        applyProcessInputs(key, processRows, formulaRows);
        aggregate.setProcessRows(processRows);
        aggregate.setFormulaRows(formulaRows);
        aggregate.setSubMaterialRows(emptyIfNull(workStandardDAO.selectSubMaterialRows(key)));
        aggregate.setSetProductRows(emptyIfNull(workStandardDAO.selectSetProductRows(key)));
        if ("child".equals(header.getItemKind()) && header.getGroupMaterialId() != null) {
            // 품규는 저장 시점의 품군 Revision(groupRevision)에 고정된다. 고정 Revision의 행을 보여주고,
            // 최신 Revision 번호는 "품군에 새 Revision" 안내용으로 함께 반환한다.
            WorkStandardHeaderVO latestSource = workStandardDAO.selectWorkStandardHeaderByMaterialId(
                    reference(tenantId, header.getGroupMaterialId()));
            WorkStandardHeaderVO sourceHeader = null;
            if (header.getGroupRevision() != null) {
                WorkStandardReferenceCondition pinned = reference(tenantId, header.getGroupMaterialId());
                pinned.setRevision(header.getGroupRevision());
                sourceHeader = workStandardDAO.selectWorkStandardHeaderByMaterialRevision(pinned);
            }
            if (sourceHeader == null) {
                sourceHeader = latestSource;
            }
            if (sourceHeader != null) {
                WorkStandardGroupSourceVO source = new WorkStandardGroupSourceVO();
                source.setWorkStandardId(sourceHeader.getWorkStandardId());
                source.setMaterialId(sourceHeader.getMaterialId());
                source.setMaterialName(sourceHeader.getMaterialName());
                source.setRevision(sourceHeader.getRevision());
                source.setLatestRevision(latestSource != null ? latestSource.getRevision() : sourceHeader.getRevision());
                WorkStandardKey sourceKey = new WorkStandardKey(tenantId, sourceHeader.getWorkStandardId());
                List<WorkStandardProcessVO> sourceProcessRows =
                        emptyIfNull(workStandardDAO.selectProcessRows(sourceKey));
                List<WorkStandardFormulaVO> sourceFormulaRows =
                        emptyIfNull(workStandardDAO.selectFormulaRows(sourceKey));
                applyProcessInputs(sourceKey, sourceProcessRows, sourceFormulaRows);
                source.setProcessRows(sourceProcessRows);
                source.setFormulaRows(sourceFormulaRows);
                aggregate.setGroupSource(source);
            }
        }
        return aggregate;
    }

    /** 연결 테이블을 읽어 공정행의 inputFormulaDetailIds(연결 순서)와 파생 표시값 inputMaterials를 채운다. */
    private void applyProcessInputs(
            WorkStandardKey key, List<WorkStandardProcessVO> processRows, List<WorkStandardFormulaVO> formulaRows)
            throws Exception {
        Map<Long, List<Long>> idsByProcess = new HashMap<Long, List<Long>>();
        List<WorkStandardProcessInputVO> inputs = workStandardDAO.selectProcessInputs(key);
        if (inputs != null) {
            List<WorkStandardProcessInputVO> ordered = new ArrayList<WorkStandardProcessInputVO>(inputs);
            Collections.sort(ordered, (left, right) -> left.getSortSeq().compareTo(right.getSortSeq()));
            for (WorkStandardProcessInputVO input : ordered) {
                List<Long> ids = idsByProcess.get(input.getProcessDetailId());
                if (ids == null) {
                    ids = new ArrayList<Long>();
                    idsByProcess.put(input.getProcessDetailId(), ids);
                }
                ids.add(input.getFormulaDetailId());
            }
        }
        Map<Long, String> orderByFormula = new HashMap<Long, String>();
        for (WorkStandardFormulaVO formula : formulaRows) {
            orderByFormula.put(formula.getFormulaDetailId(), formula.getInputOrder());
        }
        for (WorkStandardProcessVO process : processRows) {
            List<Long> ids = idsByProcess.get(process.getProcessDetailId());
            if (ids == null) {
                ids = new ArrayList<Long>();
            }
            process.setInputFormulaDetailIds(ids);
            java.util.LinkedHashSet<String> labels = new java.util.LinkedHashSet<String>();
            for (Long formulaId : ids) {
                String label = orderByFormula.get(formulaId);
                if (StringUtils.hasText(label)) {
                    labels.add(label);
                }
            }
            process.setInputMaterials(String.join(INPUT_MATERIALS_SEPARATOR, labels));
        }
    }

    private WorkStandardHeaderVO createHeader(
            Long tenantId, Long actorId, WorkStandardRequestVO request,
            ItemHierarchy hierarchy, String workStandardNo) {
        WorkStandardHeaderVO header = new WorkStandardHeaderVO();
        header.setTenantId(tenantId);
        header.setActorId(actorId);
        header.setMaterialId(request.getMaterialId());
        header.setRevision((short) 1);
        header.setItemKind(hierarchy.itemKind);
        header.setGroupMaterialId(hierarchy.groupMaterialId);
        header.setGroupRevision(hierarchy.groupRevision);
        header.setChangeTypeCode(request.getChangeType().trim());
        header.setWorkStandardNo(workStandardNo);
        header.setManagementNo(request.getManagementNo().trim());
        header.setChangeReason("");
        header.setApplyStartDt(request.getApplyStartDt());
        header.setApplyEndDt(request.getApplyEndDt());
        header.setEstablishedDt(request.getEstablishedDt());
        header.setRevisedDt(request.getRevisedDt());
        header.setProductionManagerId(request.getProductionManagerId());
        header.setResearcherId(request.getResearcherId());
        header.setSalesManagerId(request.getSalesManagerId());
        return header;
    }

    private WorkStandardHeaderVO updateHeader(
            Long tenantId,
            Long actorId,
            Long workStandardId,
            WorkStandardRequestVO request,
            WorkStandardHeaderVO existing) {
        WorkStandardHeaderVO header = createHeader(tenantId, actorId, request, new ItemHierarchy(
                existing.getItemKind(), existing.getGroupMaterialId(), existing.getGroupRevision()),
                existing.getWorkStandardNo());
        header.setWorkStandardId(workStandardId);
        header.setRevision(existing.getRevision());
        header.setChangeReason(existing.getChangeReason());
        header.setExpectedUpdatedAt(request.getExpectedUpdatedAt());
        header.setMaterialId(existing.getMaterialId());
        return header;
    }

    private ItemHierarchy resolveHierarchy(Long tenantId, MaterialInfoVO material) throws Exception {
        if ("Y".equalsIgnoreCase(material.getParentAt())) {
            return new ItemHierarchy("group", null, null);
        }
        Long parentMaterialId = material.getParentMaterialId();
        if (parentMaterialId != null
                && Boolean.TRUE.equals(workStandardDAO.selectActiveMaterial(reference(tenantId, parentMaterialId)))) {
            MaterialInfoVO parent = materialInfoDAO.selectMaterialById(materialParams(tenantId, parentMaterialId));
            if (parent != null && "Y".equalsIgnoreCase(parent.getParentAt())) {
                WorkStandardHeaderVO source = workStandardDAO.selectWorkStandardHeaderByMaterialId(
                        reference(tenantId, parentMaterialId));
                Short sourceRevision = source == null ? null : source.getRevision();
                return new ItemHierarchy("child", parentMaterialId, sourceRevision);
            }
        }
        return new ItemHierarchy("single", null, null);
    }

    private void validateHeaderRequest(WorkStandardRequestVO request, boolean update) {
        if (request == null) {
            throw new IllegalArgumentException("저장 요청이 비어 있습니다.");
        }
        if (request.getMaterialId() == null || request.getMaterialId() <= 0) {
            throw new IllegalArgumentException("품목은 필수입니다.");
        }
        if (!StringUtils.hasText(request.getChangeType())) {
            throw new IllegalArgumentException("변경구분은 필수입니다.");
        }
        if (!StringUtils.hasText(request.getManagementNo())) {
            throw new IllegalArgumentException("관리번호는 필수입니다.");
        }
        if (request.getManagementNo().trim().length() > MANAGEMENT_NO_MAX_LENGTH) {
            throw new IllegalArgumentException("관리번호는 " + MANAGEMENT_NO_MAX_LENGTH + "자 이하여야 합니다.");
        }
        if (request.getApplyStartDt() == null) {
            throw new IllegalArgumentException("적용시작일은 필수입니다.");
        }
        if (!update && request.getEstablishedDt() == null) {
            throw new IllegalArgumentException("제정일자는 필수입니다.");
        }
        if (request.getApplyEndDt() != null && request.getApplyEndDt().isBefore(request.getApplyStartDt())) {
            throw new IllegalArgumentException("적용종료일은 적용시작일보다 빠를 수 없습니다.");
        }
        if (update && request.getExpectedUpdatedAt() == null) {
            throw new IllegalArgumentException("수정 기준일시가 필요합니다.");
        }
        if (request.getProcessRows() == null || request.getFormulaRows() == null
                || request.getSubMaterialRows() == null || request.getSetProductRows() == null) {
            throw new IllegalArgumentException("공정·배합비·부재료·셋트제품 배열을 모두 전달해야 합니다.");
        }
    }

    private void validateRequest(
            Long tenantId, WorkStandardRequestVO request, String itemKind, String materialDivisionCode) throws Exception {
        if (!activeCommonCode(tenantId, CHANGE_TYPE_GROUP, request.getChangeType().trim())) {
            throw new IllegalArgumentException("사용할 수 없는 변경구분입니다.");
        }
        validateUsers(tenantId, request);
        Set<String> clientKeys = validateFormulas(tenantId, request.getFormulaRows(), itemKind, request.getMaterialId());
        validateProcesses(tenantId, request.getProcessRows(), clientKeys);
        validateSubMaterials(tenantId, request.getSubMaterialRows());
        validateSetProducts(tenantId, request.getSetProductRows(), materialDivisionCode);
    }

    private List<String> normalizeChangeTypeCodes(
            Long tenantId, List<String> requestedCodes, boolean revision) throws Exception {
        List<String> activeCodes = emptyIfNull(workStandardDAO.selectActiveChangeTypeCodes(tenantId));
        Set<String> activeCodeSet = new HashSet<String>(activeCodes);
        Set<String> requestedCodeSet = new HashSet<String>();
        if (requestedCodes != null) {
            for (String code : requestedCodes) {
                if (!StringUtils.hasText(code)) {
                    throw new IllegalArgumentException("사용할 수 없는 변경구분입니다.");
                }
                String normalizedCode = code.trim();
                if (!activeCodeSet.contains(normalizedCode)) {
                    throw new IllegalArgumentException("사용할 수 없는 변경구분입니다.");
                }
                if (revision && NEW_CHANGE_TYPE.equalsIgnoreCase(normalizedCode)) {
                    throw new IllegalArgumentException("버전 갱신에는 신규등록 변경구분을 사용할 수 없습니다.");
                }
                requestedCodeSet.add(normalizedCode);
            }
        }
        if (revision && requestedCodeSet.isEmpty()) {
            throw new IllegalArgumentException("버전 갱신 변경구분을 하나 이상 선택해 주세요.");
        }
        List<String> normalizedCodes = new ArrayList<String>();
        for (String activeCode : activeCodes) {
            if (requestedCodeSet.contains(activeCode)) {
                normalizedCodes.add(activeCode);
            }
        }
        return normalizedCodes;
    }

    private void writeChangeTypeRows(
            Long tenantId, Long actorId, Long workStandardId, List<String> changeTypeCodes) throws Exception {
        List<WorkStandardChangeTypeVO> rows = new ArrayList<WorkStandardChangeTypeVO>();
        for (String changeTypeCode : changeTypeCodes) {
            WorkStandardChangeTypeVO row = new WorkStandardChangeTypeVO();
            row.setTenantId(tenantId);
            row.setWorkStandardId(workStandardId);
            row.setChangeTypeCode(changeTypeCode);
            row.setActorId(actorId);
            rows.add(row);
        }
        workStandardDAO.insertWorkStandardChangeTypeRows(rows);
    }

    private void validateUsers(Long tenantId, WorkStandardRequestVO request) throws Exception {
        Long[] userIds = new Long[] {
                request.getProductionManagerId(), request.getResearcherId(), request.getSalesManagerId()
        };
        for (Long userId : userIds) {
            if (userId != null && !Boolean.TRUE.equals(workStandardDAO.selectActiveUser(reference(tenantId, userId)))) {
                throw new IllegalArgumentException("담당자는 현재 테넌트의 사용 중인 사용자여야 합니다.");
            }
        }
    }

    private void validateProcesses(
            Long tenantId, List<WorkStandardRequestVO.ProcessRow> rows, Set<String> clientKeys) throws Exception {
        Set<String> linkedKeys = new HashSet<String>();
        for (WorkStandardRequestVO.ProcessRow row : rows) {
            if (row == null || row.getProcessMapId() == null || row.getProcessMapId() <= 0) {
                throw new IllegalArgumentException("공정행의 공정·작업장 연결은 필수입니다.");
            }
            if (!StringUtils.hasText(row.getDescription())) {
                throw new IllegalArgumentException("공정행의 작업설명은 필수입니다.");
            }
            if (row.getInputFormulaKeys() != null) {
                Set<String> rowKeys = new HashSet<String>();
                for (String key : row.getInputFormulaKeys()) {
                    if (!StringUtils.hasText(key) || !clientKeys.contains(key)) {
                        throw new IllegalArgumentException(UNKNOWN_INPUT_FORMULA_MESSAGE);
                    }
                    if (!rowKeys.add(key)) {
                        throw new IllegalArgumentException(DUPLICATE_INPUT_IN_ROW_MESSAGE);
                    }
                    if (!linkedKeys.add(key)) {
                        throw new IllegalArgumentException(DUPLICATE_INPUT_FORMULA_MESSAGE);
                    }
                }
            }
            if (!Boolean.TRUE.equals(workStandardDAO.selectActiveProcessMap(
                    reference(tenantId, row.getProcessMapId())))) {
                throw new IllegalArgumentException("공정행의 작업장·공정 연결을 확인할 수 없습니다.");
            }
        }
    }

    private Set<String> validateFormulas(
            Long tenantId, List<WorkStandardRequestVO.FormulaRow> rows, String itemKind, Long rootMaterialId)
            throws Exception {
        if ("child".equals(itemKind) && !rows.isEmpty()) {
            throw new IllegalArgumentException("품규 자체 배합비는 저장할 수 없습니다.");
        }
        Set<String> clientKeys = new HashSet<String>();
        for (WorkStandardRequestVO.FormulaRow row : rows) {
            if (row == null || row.getMaterialId() == null || row.getMaterialId() <= 0) {
                throw new IllegalArgumentException("배합비 원료는 필수입니다.");
            }
            if (!StringUtils.hasText(row.getInputOrder())) {
                throw new IllegalArgumentException("배합비 투입순서는 필수입니다.");
            }
            String inputOrder = normalizeInputOrder(row.getInputOrder());
            if (inputOrder.indexOf('>') >= 0 || inputOrder.indexOf(',') >= 0) {
                throw new IllegalArgumentException(INPUT_ORDER_FORBIDDEN_MESSAGE);
            }
            if (inputOrder.length() > INPUT_ORDER_MAX_LENGTH) {
                throw new IllegalArgumentException(INPUT_ORDER_LENGTH_MESSAGE);
            }
            row.setInputOrder(inputOrder);
            if (StringUtils.hasText(row.getClientKey()) && !clientKeys.add(row.getClientKey())) {
                throw new IllegalArgumentException(DUPLICATE_CLIENT_KEY_MESSAGE);
            }
            String bomType = StringUtils.hasText(row.getBomType()) ? row.getBomType().trim() : BOM_TYPE_PURCHASE;
            if (!activeCommonCode(tenantId, BOM_TYPE_GROUP, bomType)) {
                throw new IllegalArgumentException(BOM_TYPE_MESSAGE);
            }
            row.setBomType(bomType);
            requireActiveMaterial(tenantId, row.getMaterialId());
        }
        if (!"child".equals(itemKind)) {
            if (rows.isEmpty()) {
                throw new IllegalArgumentException("배합비 중량 합계는 0보다 커야 합니다.");
            }
            DecimalPolicy policy = DecimalPolicy.forModule("COMMON",
                    systemPolicyService.getGridDecimals(tenantId), DecimalColumnContract.forDocument("co.workStandard"));
            FormulaWeightCalculator.calculate(rows, policy);
        }
        rejectCircularSemiReferences(tenantId, rows, rootMaterialId);
        return clientKeys;
    }

    /**
     * 반제품 행을 따라 각 원료의 최신 작업표준서 배합비를 끝까지 따라가며, 이 품목 자신으로 되돌아오면 거부한다.
     * 화면은 1레벨만 보여 주지만 순환은 깊이와 무관한 데이터 오류이므로 저장 시에는 전체 깊이를 검사한다.
     */
    private void rejectCircularSemiReferences(
            Long tenantId, List<WorkStandardRequestVO.FormulaRow> rows, Long rootMaterialId) throws Exception {
        List<Long> pending = new ArrayList<Long>();
        for (WorkStandardRequestVO.FormulaRow row : rows) {
            if (BOM_TYPE_SEMI.equals(row.getBomType())) {
                pending.add(row.getMaterialId());
            }
        }
        Set<Long> visited = new HashSet<Long>();
        while (!pending.isEmpty()) {
            Long materialId = pending.remove(pending.size() - 1);
            if (materialId.equals(rootMaterialId)) {
                throw new IllegalArgumentException(CIRCULAR_SEMI_MESSAGE);
            }
            if (!visited.add(materialId)) {
                continue;
            }
            WorkStandardHeaderVO latest = workStandardDAO.selectWorkStandardHeaderByMaterialId(
                    reference(tenantId, materialId));
            if (latest == null) {
                continue;
            }
            for (WorkStandardFormulaVO child : emptyIfNull(workStandardDAO.selectFormulaRows(
                    new WorkStandardKey(tenantId, latest.getWorkStandardId())))) {
                if (BOM_TYPE_SEMI.equals(child.getBomType()) && child.getMaterialId() != null) {
                    pending.add(child.getMaterialId());
                }
            }
        }
    }

    private String normalizeInputOrder(String value) {
        return value.replaceAll("[\\s\\u00A0\\u3000]+", " ").trim();
    }

    private void validateSubMaterials(Long tenantId, List<WorkStandardRequestVO.SubMaterialRow> rows)
            throws Exception {
        for (WorkStandardRequestVO.SubMaterialRow row : rows) {
            if (row == null) {
                throw new IllegalArgumentException("부재료 행을 확인해 주세요.");
            }
            if (isEmpty(row)) {
                continue;
            }
            if (row.getMaterialId() == null || row.getMaterialId() <= 0) {
                throw new IllegalArgumentException("입력한 부재료 행에 품목을 지정해 주세요.");
            }
            if (!isPositive(row.getRequiredQty())) {
                throw new IllegalArgumentException("부재료 수량은 0보다 커야 합니다.");
            }
            requireActiveMaterial(tenantId, row.getMaterialId());
        }
    }

    private void validateSetProducts(
            Long tenantId, List<WorkStandardRequestVO.SetProductRow> rows, String materialDivisionCode)
            throws Exception {
        for (WorkStandardRequestVO.SetProductRow row : rows) {
            if (row == null) {
                throw new IllegalArgumentException("셋트제품 행을 확인해 주세요.");
            }
            if (isEmpty(row)) {
                continue;
            }
            if (!SET_MATERIAL_DIVISION.equals(materialDivisionCode)) {
                throw new IllegalArgumentException(SET_PRODUCT_DIVISION_MESSAGE);
            }
            if (row.getMaterialId() == null || row.getMaterialId() <= 0) {
                throw new IllegalArgumentException("입력한 셋트제품 행에 품목을 지정해 주세요.");
            }
            if (!isPositive(row.getQty())) {
                throw new IllegalArgumentException("셋트제품 수량은 0보다 커야 합니다.");
            }
            requireActiveMaterial(tenantId, row.getMaterialId());
        }
    }

    /** 수정 시 기존 연결이 있는 공정행이 inputFormulaKeys를 보내지 않으면(null) 연결이 조용히 지워지므로 거부한다. */
    private void requireInputKeysForLinkedRows(WorkStandardRequestVO request, WorkStandardAggregateVO before) {
        Set<Long> linkedProcessIds = new HashSet<Long>();
        for (WorkStandardProcessVO row : before.getProcessRows()) {
            if (row.getProcessDetailId() != null && row.getInputFormulaDetailIds() != null
                    && !row.getInputFormulaDetailIds().isEmpty()) {
                linkedProcessIds.add(row.getProcessDetailId());
            }
        }
        if (linkedProcessIds.isEmpty()) {
            return;
        }
        for (WorkStandardRequestVO.ProcessRow row : request.getProcessRows()) {
            if (row != null && row.getInputFormulaKeys() == null && row.getProcessDetailId() != null
                    && linkedProcessIds.contains(row.getProcessDetailId())) {
                throw new IllegalArgumentException(MISSING_INPUT_KEYS_MESSAGE);
            }
        }
    }

    private void requireVersionUpdateWhenProcessOrFormulaChanged(
            WorkStandardRequestVO request, WorkStandardAggregateVO before) {
        if (!sameProcessRows(request.getProcessRows(), before.getProcessRows())
                || !sameFormulaRows(request.getFormulaRows(), before.getFormulaRows())
                || !sameProcessInputs(request, before.getProcessRows())) {
            throw conflict(VERSION_UPDATE_REQUIRED_MESSAGE);
        }
    }

    private boolean sameProcessRows(
            List<WorkStandardRequestVO.ProcessRow> requested, List<WorkStandardProcessVO> existing) {
        List<WorkStandardProcessVO> existingRows = emptyIfNull(existing);
        if (requested.size() != existingRows.size()) {
            return false;
        }
        for (int i = 0; i < requested.size(); i++) {
            WorkStandardRequestVO.ProcessRow requestRow = requested.get(i);
            WorkStandardProcessVO existingRow = existingRows.get(i);
            if (!Objects.equals(existingRow.getProcessDetailId(), requestRow.getProcessDetailId())
                    || !Objects.equals(existingRow.getSortSeq(), Integer.valueOf(i + 1))
                    || !Objects.equals(existingRow.getProcessMapId(), requestRow.getProcessMapId())
                    || !Objects.equals(existingRow.getDescription(), requestRow.getDescription())
                    || !Objects.equals(existingRow.getImportant(), requestRow.getImportant())
                    || !sameDecimal(existingRow.getTempFrom(), requestRow.getTempFrom())
                    || !sameDecimal(existingRow.getTempTo(), requestRow.getTempTo())
                    || !sameDecimal(existingRow.getTempTol(), requestRow.getTempTol())
                    || !sameDecimal(existingRow.getDurationFrom(), requestRow.getDurationFrom())
                    || !sameDecimal(existingRow.getDurationTo(), requestRow.getDurationTo())
                    || !sameDecimal(existingRow.getDurationTol(), requestRow.getDurationTol())
                    || !sameDecimal(existingRow.getRpmFrom(), requestRow.getRpmFrom())
                    || !sameDecimal(existingRow.getRpmTo(), requestRow.getRpmTo())
                    || !sameDecimal(existingRow.getRpmTol(), requestRow.getRpmTol())
                    || !Objects.equals(existingRow.getFilterTool(), requestRow.getFilterTool())
                    || !sameDecimal(existingRow.getFilterValue(), requestRow.getFilterValue())
                    || !Objects.equals(existingRow.getFilterUnit(), requestRow.getFilterUnit())
                    || !Objects.equals(existingRow.getRemark(), requestRow.getRemark())) {
                return false;
            }
        }
        return true;
    }

    private boolean sameFormulaRows(
            List<WorkStandardRequestVO.FormulaRow> requested, List<WorkStandardFormulaVO> existing) {
        List<WorkStandardFormulaVO> existingRows = emptyIfNull(existing);
        if (requested.size() != existingRows.size()) {
            return false;
        }
        for (int i = 0; i < requested.size(); i++) {
            WorkStandardRequestVO.FormulaRow requestRow = requested.get(i);
            WorkStandardFormulaVO existingRow = existingRows.get(i);
            if (!Objects.equals(existingRow.getFormulaDetailId(), requestRow.getFormulaDetailId())
                    || !Objects.equals(existingRow.getSortSeq(), Integer.valueOf(i + 1))
                    || !Objects.equals(existingRow.getMaterialId(), requestRow.getMaterialId())
                    || !Objects.equals(existingRow.getInputOrder(), requestRow.getInputOrder())
                    || !sameDecimal(existingRow.getContentWeight(), requestRow.getContentWeight())
                    || !sameDecimal(existingRow.getContentPercent(), requestRow.getContentPercent())
                    || !Objects.equals(StringUtils.hasText(existingRow.getBomType())
                            ? existingRow.getBomType().trim() : BOM_TYPE_PURCHASE, requestRow.getBomType())
                    || !Objects.equals(existingRow.getMaterialDissolving(), requestRow.getMaterialDissolving())) {
                return false;
            }
        }
        return true;
    }

    private boolean sameProcessInputs(WorkStandardRequestVO request, List<WorkStandardProcessVO> existing) {
        List<WorkStandardProcessVO> existingRows = emptyIfNull(existing);
        List<WorkStandardRequestVO.ProcessRow> requestedProcesses = request.getProcessRows();
        if (requestedProcesses.size() != existingRows.size()) {
            return false;
        }
        Map<String, Long> formulaIdByClientKey = new HashMap<String, Long>();
        for (WorkStandardRequestVO.FormulaRow formula : request.getFormulaRows()) {
            if (formula != null && StringUtils.hasText(formula.getClientKey())) {
                formulaIdByClientKey.put(formula.getClientKey(), formula.getFormulaDetailId());
            }
        }
        for (int i = 0; i < requestedProcesses.size(); i++) {
            List<String> keys = requestedProcesses.get(i).getInputFormulaKeys();
            List<String> requestedKeys = keys == null ? Collections.<String>emptyList() : keys;
            List<Long> existingIds = emptyIfNull(existingRows.get(i).getInputFormulaDetailIds());
            if (requestedKeys.size() != existingIds.size()) {
                return false;
            }
            for (int j = 0; j < requestedKeys.size(); j++) {
                if (!Objects.equals(formulaIdByClientKey.get(requestedKeys.get(j)), existingIds.get(j))) {
                    return false;
                }
            }
        }
        return true;
    }

    private boolean sameDecimal(BigDecimal first, BigDecimal second) {
        return first == null ? second == null : second != null && first.compareTo(second) == 0;
    }

    private void writeDetails(
            Long tenantId, Long actorId, Long workStandardId, WorkStandardRequestVO request,
            String itemKind, WorkStandardAggregateVO before) throws Exception {
        List<WorkStandardProcessVO> processRows = processRows(tenantId, workStandardId, actorId, request);
        List<WorkStandardFormulaVO> formulaRows = formulaRows(tenantId, workStandardId, actorId, request, itemKind);
        List<WorkStandardSubMaterialVO> subMaterialRows =
                subMaterialRows(tenantId, workStandardId, actorId, request);
        List<WorkStandardSetProductVO> setProductRows =
                setProductRows(tenantId, workStandardId, actorId, request);

        if (before != null) {
            // 연결(FK RESTRICT)을 먼저 지워야 공정·배합비 행을 삭제할 수 있다. 연결은 아래에서 다시 쓴다.
            workStandardDAO.deleteProcessInputs(new WorkStandardKey(tenantId, workStandardId));
            workStandardDAO.deleteProcessRowsExceptIds(
                    batch(tenantId, actorId, workStandardId, rowsWithIds(processRows, WorkStandardProcessVO::getProcessDetailId)));
            workStandardDAO.deleteFormulaRowsExceptIds(
                    batch(tenantId, actorId, workStandardId, rowsWithIds(formulaRows, WorkStandardFormulaVO::getFormulaDetailId)));
            workStandardDAO.deleteSubMaterialRowsExceptIds(
                    batch(tenantId, actorId, workStandardId, rowsWithIds(subMaterialRows, WorkStandardSubMaterialVO::getSubMaterialDetailId)));
            workStandardDAO.deleteSetProductRowsExceptIds(
                    batch(tenantId, actorId, workStandardId, rowsWithIds(setProductRows, WorkStandardSetProductVO::getSetProductDetailId)));
            workStandardDAO.shiftProcessSortSequences(
                    batch(tenantId, actorId, workStandardId, rowsWithIds(processRows, WorkStandardProcessVO::getProcessDetailId)));
            workStandardDAO.shiftFormulaSortSequences(
                    batch(tenantId, actorId, workStandardId, rowsWithIds(formulaRows, WorkStandardFormulaVO::getFormulaDetailId)));
            workStandardDAO.shiftSubMaterialSortSequences(
                    batch(tenantId, actorId, workStandardId, rowsWithIds(subMaterialRows, WorkStandardSubMaterialVO::getSubMaterialDetailId)));
            workStandardDAO.shiftSetProductSortSequences(
                    batch(tenantId, actorId, workStandardId, rowsWithIds(setProductRows, WorkStandardSetProductVO::getSetProductDetailId)));
            preserveRegistrationAudit(processRows, before.getProcessRows(), WorkStandardProcessVO::getProcessDetailId);
            preserveRegistrationAudit(formulaRows, before.getFormulaRows(), WorkStandardFormulaVO::getFormulaDetailId);
            preserveRegistrationAudit(
                    subMaterialRows, before.getSubMaterialRows(), WorkStandardSubMaterialVO::getSubMaterialDetailId);
            preserveRegistrationAudit(
                    setProductRows, before.getSetProductRows(), WorkStandardSetProductVO::getSetProductDetailId);
        }

        insertProcessRows(tenantId, actorId, workStandardId, processRows);
        insertFormulaRows(tenantId, actorId, workStandardId, formulaRows);
        insertProcessInputs(tenantId, actorId, workStandardId, request, itemKind);
        insertSubMaterialRows(tenantId, actorId, workStandardId, subMaterialRows);
        insertSetProductRows(tenantId, actorId, workStandardId, setProductRows);
    }

    /**
     * 요청의 inputFormulaKeys(배합비 clientKey)를 저장된 행 ID로 풀어 연결을 다시 쓴다. 행은 sort_seq가 요청 순서와
     * 같으므로 저장 후 sort_seq 순으로 읽어 요청 위치와 ID를 대응시킨다.
     */
    private void insertProcessInputs(
            Long tenantId, Long actorId, Long workStandardId, WorkStandardRequestVO request, String itemKind)
            throws Exception {
        boolean hasLinks = false;
        for (WorkStandardRequestVO.ProcessRow row : request.getProcessRows()) {
            if (row.getInputFormulaKeys() != null && !row.getInputFormulaKeys().isEmpty()) {
                hasLinks = true;
                break;
            }
        }
        if (!hasLinks || "child".equals(itemKind)) {
            return;
        }
        WorkStandardKey key = new WorkStandardKey(tenantId, workStandardId);
        List<WorkStandardProcessVO> savedProcesses = emptyIfNull(workStandardDAO.selectProcessRows(key));
        List<WorkStandardFormulaVO> savedFormulas = emptyIfNull(workStandardDAO.selectFormulaRows(key));
        if (savedProcesses.size() != request.getProcessRows().size()
                || savedFormulas.size() != request.getFormulaRows().size()) {
            throw new IllegalStateException("투입원료 연결 대상 행을 확인할 수 없습니다.");
        }
        Map<String, Long> formulaIdByKey = new HashMap<String, Long>();
        for (int i = 0; i < request.getFormulaRows().size(); i++) {
            String clientKey = request.getFormulaRows().get(i).getClientKey();
            if (StringUtils.hasText(clientKey)) {
                formulaIdByKey.put(clientKey, savedFormulas.get(i).getFormulaDetailId());
            }
        }
        List<WorkStandardProcessInputVO> links = new ArrayList<WorkStandardProcessInputVO>();
        for (int i = 0; i < request.getProcessRows().size(); i++) {
            List<String> keys = request.getProcessRows().get(i).getInputFormulaKeys();
            if (keys == null) {
                continue;
            }
            int sequence = 1;
            for (String clientKey : keys) {
                WorkStandardProcessInputVO link = new WorkStandardProcessInputVO();
                link.setProcessDetailId(savedProcesses.get(i).getProcessDetailId());
                link.setFormulaDetailId(formulaIdByKey.get(clientKey));
                link.setSortSeq(sequence++);
                links.add(link);
            }
        }
        WorkStandardProcessInputBatchVO batch = new WorkStandardProcessInputBatchVO();
        batch.setTenantId(tenantId);
        batch.setActorId(actorId);
        batch.setWorkStandardId(workStandardId);
        batch.setRows(links);
        workStandardDAO.insertProcessInputs(batch);
    }

    private List<WorkStandardProcessVO> processRows(
            Long tenantId, Long workStandardId, Long actorId, WorkStandardRequestVO request) {
        List<WorkStandardProcessVO> rows = new ArrayList<>();
        int sequence = 1;
        for (WorkStandardRequestVO.ProcessRow source : request.getProcessRows()) {
            WorkStandardProcessVO row = new WorkStandardProcessVO();
            row.setProcessDetailId(source.getProcessDetailId());
            row.setTenantId(tenantId);
            row.setWorkStandardId(workStandardId);
            row.setActorId(actorId);
            row.setSortSeq(sequence++);
            row.setProcessMapId(source.getProcessMapId());
            row.setDescription(source.getDescription());
            row.setImportant(source.getImportant());
            row.setTempFrom(source.getTempFrom());
            row.setTempTo(source.getTempTo());
            row.setTempTol(source.getTempTol());
            row.setDurationFrom(source.getDurationFrom());
            row.setDurationTo(source.getDurationTo());
            row.setDurationTol(source.getDurationTol());
            row.setRpmFrom(source.getRpmFrom());
            row.setRpmTo(source.getRpmTo());
            row.setRpmTol(source.getRpmTol());
            row.setFilterTool(source.getFilterTool());
            row.setFilterValue(source.getFilterValue());
            row.setFilterUnit(source.getFilterUnit());
            row.setRemark(source.getRemark());
            rows.add(row);
        }
        return rows;
    }

    private List<WorkStandardFormulaVO> formulaRows(
            Long tenantId, Long workStandardId, Long actorId, WorkStandardRequestVO request, String itemKind)
            throws Exception {
        List<WorkStandardFormulaVO> rows = new ArrayList<>();
        if ("child".equals(itemKind)) {
            return rows;
        }
        int sequence = 1;
        for (WorkStandardRequestVO.FormulaRow source : request.getFormulaRows()) {
            MaterialInfoVO material = requireActiveMaterial(tenantId, source.getMaterialId());
            WorkStandardFormulaVO row = new WorkStandardFormulaVO();
            row.setFormulaDetailId(source.getFormulaDetailId());
            row.setTenantId(tenantId);
            row.setWorkStandardId(workStandardId);
            row.setActorId(actorId);
            row.setSortSeq(sequence++);
            row.setInputOrder(source.getInputOrder().trim());
            row.setMaterialId(source.getMaterialId());
            row.setUnit(StringUtils.hasText(material.getUnit()) ? material.getUnit() : "");
            row.setContentWeight(source.getContentWeight());
            row.setContentPercent(source.getContentPercent());
            row.setContentWeight(source.getContentWeight());
            row.setBomType(source.getBomType());
            row.setMaterialDissolving(source.getMaterialDissolving());
            rows.add(row);
        }
        return rows;
    }

    private List<WorkStandardSubMaterialVO> subMaterialRows(
            Long tenantId, Long workStandardId, Long actorId, WorkStandardRequestVO request) {
        List<WorkStandardSubMaterialVO> rows = new ArrayList<>();
        int sequence = 1;
        for (WorkStandardRequestVO.SubMaterialRow source : request.getSubMaterialRows()) {
            if (isEmpty(source)) {
                continue;
            }
            WorkStandardSubMaterialVO row = new WorkStandardSubMaterialVO();
            row.setSubMaterialDetailId(source.getSubMaterialDetailId());
            row.setTenantId(tenantId);
            row.setWorkStandardId(workStandardId);
            row.setActorId(actorId);
            row.setSortSeq(sequence++);
            row.setMaterialId(source.getMaterialId());
            row.setRequiredQty(source.getRequiredQty());
            row.setConsumeProcess(source.getConsumeProcess());
            row.setBomType(source.getBomType());
            rows.add(row);
        }
        return rows;
    }

    private List<WorkStandardSetProductVO> setProductRows(
            Long tenantId, Long workStandardId, Long actorId, WorkStandardRequestVO request) {
        List<WorkStandardSetProductVO> rows = new ArrayList<>();
        int sequence = 1;
        for (WorkStandardRequestVO.SetProductRow source : request.getSetProductRows()) {
            if (isEmpty(source)) {
                continue;
            }
            WorkStandardSetProductVO row = new WorkStandardSetProductVO();
            row.setSetProductDetailId(source.getSetProductDetailId());
            row.setTenantId(tenantId);
            row.setWorkStandardId(workStandardId);
            row.setActorId(actorId);
            row.setSortSeq(sequence++);
            row.setMaterialId(source.getMaterialId());
            row.setQty(source.getQty());
            row.setConsumeProcess(source.getConsumeProcess());
            row.setBomType(source.getBomType());
            row.setRemark(source.getRemark());
            rows.add(row);
        }
        return rows;
    }

    private void validateDetailIds(WorkStandardRequestVO request, WorkStandardAggregateVO before) {
        List<WorkStandardProcessVO> existingProcesses =
                before == null ? Collections.<WorkStandardProcessVO>emptyList() : before.getProcessRows();
        List<WorkStandardFormulaVO> existingFormulas =
                before == null ? Collections.<WorkStandardFormulaVO>emptyList() : before.getFormulaRows();
        List<WorkStandardSubMaterialVO> existingSubMaterials =
                before == null ? Collections.<WorkStandardSubMaterialVO>emptyList() : before.getSubMaterialRows();
        List<WorkStandardSetProductVO> existingSetProducts =
                before == null ? Collections.<WorkStandardSetProductVO>emptyList() : before.getSetProductRows();

        validateDetailIds(request.getProcessRows(), existingProcesses,
                WorkStandardRequestVO.ProcessRow::getProcessDetailId, WorkStandardProcessVO::getProcessDetailId,
                "공정");
        validateDetailIds(request.getFormulaRows(), existingFormulas,
                WorkStandardRequestVO.FormulaRow::getFormulaDetailId, WorkStandardFormulaVO::getFormulaDetailId,
                "배합비");
        validateDetailIds(request.getSubMaterialRows(), existingSubMaterials,
                WorkStandardRequestVO.SubMaterialRow::getSubMaterialDetailId,
                WorkStandardSubMaterialVO::getSubMaterialDetailId, "부재료");
        validateDetailIds(request.getSetProductRows(), existingSetProducts,
                WorkStandardRequestVO.SetProductRow::getSetProductDetailId,
                WorkStandardSetProductVO::getSetProductDetailId, "셋트제품");
    }

    private <R, T> void validateDetailIds(
            List<R> requestedRows, List<T> existingRows, Function<R, Long> requestedId,
            Function<T, Long> existingId, String label) {
        Set<Long> allowedIds = new HashSet<Long>();
        for (T row : existingRows) {
            Long id = existingId.apply(row);
            if (id != null) {
                allowedIds.add(id);
            }
        }
        Set<Long> seenIds = new HashSet<Long>();
        for (R row : requestedRows) {
            Long id = requestedId.apply(row);
            if (id != null && (!allowedIds.contains(id) || !seenIds.add(id))) {
                throw new IllegalArgumentException(label + " 상세 ID가 현재 작업표준서에 없거나 중복되었습니다.");
            }
        }
    }

    private <T extends egovframework.let.co.master.workstandard.domain.model.WorkStandardDetailVO>
            List<T> rowsWithIds(List<T> rows, Function<T, Long> id) {
        List<T> retained = new ArrayList<T>();
        for (T row : rows) {
            if (id.apply(row) != null) {
                retained.add(row);
            }
        }
        return retained;
    }

    private <T extends egovframework.let.co.master.workstandard.domain.model.WorkStandardDetailVO>
            void preserveRegistrationAudit(List<T> rows, List<T> existingRows, Function<T, Long> id) {
        Map<Long, T> existingById = new HashMap<Long, T>();
        for (T existing : existingRows) {
            Long existingId = id.apply(existing);
            if (existingId != null) {
                existingById.put(existingId, existing);
            }
        }
        for (T row : rows) {
            T existing = existingById.get(id.apply(row));
            if (existing != null) {
                row.setCreatedAt(existing.getCreatedAt());
                row.setCreatedBy(existing.getCreatedBy());
            }
        }
    }

    private void insertProcessRows(
            Long tenantId, Long actorId, Long workStandardId, List<WorkStandardProcessVO> rows) throws Exception {
        if (!rows.isEmpty()) {
            workStandardDAO.insertProcessRows(batch(tenantId, actorId, workStandardId, rows));
        }
    }

    private void insertFormulaRows(
            Long tenantId, Long actorId, Long workStandardId, List<WorkStandardFormulaVO> rows) throws Exception {
        if (!rows.isEmpty()) {
            workStandardDAO.insertFormulaRows(batch(tenantId, actorId, workStandardId, rows));
        }
    }

    private void insertSubMaterialRows(
            Long tenantId, Long actorId, Long workStandardId, List<WorkStandardSubMaterialVO> rows)
            throws Exception {
        if (!rows.isEmpty()) {
            workStandardDAO.insertSubMaterialRows(batch(tenantId, actorId, workStandardId, rows));
        }
    }

    private void insertSetProductRows(
            Long tenantId, Long actorId, Long workStandardId, List<WorkStandardSetProductVO> rows)
            throws Exception {
        if (!rows.isEmpty()) {
            workStandardDAO.insertSetProductRows(batch(tenantId, actorId, workStandardId, rows));
        }
    }

    private <T extends egovframework.let.co.master.workstandard.domain.model.WorkStandardDetailVO>
            WorkStandardDetailBatchVO<T> batch(Long tenantId, Long actorId, Long workStandardId, List<T> rows) {
        WorkStandardDetailBatchVO<T> batch = new WorkStandardDetailBatchVO<>();
        batch.setTenantId(tenantId);
        batch.setWorkStandardId(workStandardId);
        batch.setActorId(actorId);
        batch.setRows(rows);
        return batch;
    }

    private MaterialInfoVO requireActiveMaterial(Long tenantId, Long materialId) throws Exception {
        if (materialId == null || materialId <= 0
                || !Boolean.TRUE.equals(workStandardDAO.selectActiveMaterial(reference(tenantId, materialId)))) {
            throw new IllegalArgumentException("현재 테넌트에서 사용 중인 품목을 찾을 수 없습니다.");
        }
        MaterialInfoVO material = materialInfoDAO.selectMaterialById(materialParams(tenantId, materialId));
        if (material == null) {
            throw new IllegalArgumentException("현재 테넌트에서 사용 중인 품목을 찾을 수 없습니다.");
        }
        return material;
    }

    private boolean activeCommonCode(Long tenantId, String groupCode, String itemCode) throws Exception {
        WorkStandardReferenceCondition condition = new WorkStandardReferenceCondition();
        condition.setTenantId(tenantId);
        condition.setGroupCode(groupCode);
        condition.setItemCode(itemCode);
        return Boolean.TRUE.equals(workStandardDAO.selectActiveCommonCode(condition));
    }

    private WorkStandardReferenceCondition reference(Long tenantId, Long referenceId) {
        WorkStandardReferenceCondition condition = new WorkStandardReferenceCondition();
        condition.setTenantId(tenantId);
        condition.setReferenceId(referenceId);
        return condition;
    }

    private Map<String, Object> materialParams(Long tenantId, Long materialId) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("materialId", materialId);
        return params;
    }

    private boolean isEmpty(WorkStandardRequestVO.SubMaterialRow row) {
        return row.getMaterialId() == null && row.getRequiredQty() == null
                && !StringUtils.hasText(row.getConsumeProcess()) && !StringUtils.hasText(row.getBomType());
    }

    private boolean isEmpty(WorkStandardRequestVO.SetProductRow row) {
        return row.getMaterialId() == null && row.getQty() == null && !StringUtils.hasText(row.getRemark())
                && !StringUtils.hasText(row.getConsumeProcess()) && !StringUtils.hasText(row.getBomType());
    }

    private boolean isPositive(BigDecimal value) {
        return value != null && value.compareTo(BigDecimal.ZERO) > 0;
    }

    private String generateWorkStandardNo(Long tenantId) throws Exception {
        String dateKey = LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE);
        Long sequence = idSequenceService.nextValue(
                WORK_STANDARD_NO_GENERATOR, tenantId.toString(), dateKey);
        if (sequence == null || sequence.longValue() < 1L) {
            throw new IllegalStateException("작업표준서 번호를 생성할 수 없습니다.");
        }
        return String.format(Locale.ROOT, "WS-%s-%04d", dateKey, sequence);
    }

    private <T> List<T> emptyIfNull(List<T> rows) {
        return rows == null ? Collections.<T>emptyList() : rows;
    }

    /** 이력·댓글 작성자는 다른 업무와 같이 로그인 코드로 남긴다. 찾지 못하면 사용자 ID를 쓴다. */
    private String historyActor(Long tenantId, Long actorId) {
        try {
            String loginCode = workStandardDAO.selectLoginCodeByUserId(reference(tenantId, actorId));
            if (loginCode != null && !loginCode.trim().isEmpty()) {
                return loginCode.trim();
            }
        } catch (Exception ignored) {
            // 작성자 표기 조회 실패가 업무 저장을 막지 않는다.
        }
        return String.valueOf(actorId);
    }

    private void requireIdentity(Long tenantId, Long actorId) {
        requireTenant(tenantId);
        if (actorId == null || actorId <= 0) {
            throw new IllegalArgumentException("인증 사용자 정보가 필요합니다.");
        }
    }

    private void requireTenant(Long tenantId) {
        if (tenantId == null || tenantId <= 0) {
            throw new IllegalArgumentException("인증 테넌트 정보가 필요합니다.");
        }
    }

    private void requireDocumentId(Long workStandardId) {
        if (workStandardId == null || workStandardId <= 0) {
            throw new IllegalArgumentException("올바른 작업표준서 ID가 필요합니다.");
        }
    }

    private ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "작업표준서를 찾을 수 없습니다.");
    }

    private ResponseStatusException duplicateConflict(DuplicateKeyException ex) {
        Throwable cause = ex.getMostSpecificCause();
        String detail = cause != null && cause.getMessage() != null ? cause.getMessage() : ex.getMessage();
        if (detail != null && detail.contains(MANAGEMENT_NO_CONSTRAINT)) {
            return conflict(DUPLICATE_MANAGEMENT_NO_MESSAGE);
        }
        return conflict(DUPLICATE_MATERIAL_MESSAGE);
    }

    private ResponseStatusException revisionDuplicateConflict(DuplicateKeyException ex) {
        Throwable cause = ex.getMostSpecificCause();
        String detail = cause != null && cause.getMessage() != null ? cause.getMessage() : ex.getMessage();
        if (detail != null && detail.contains(MANAGEMENT_NO_CONSTRAINT)) {
            return conflict(DUPLICATE_MANAGEMENT_NO_MESSAGE);
        }
        return conflict(NOT_LATEST_REVISION_MESSAGE);
    }

    private ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    private static final class ItemHierarchy {
        private final String itemKind;
        private final Long groupMaterialId;
        private final Short groupRevision;

        private ItemHierarchy(String itemKind, Long groupMaterialId, Short groupRevision) {
            this.itemKind = itemKind;
            this.groupMaterialId = groupMaterialId;
            this.groupRevision = groupRevision;
        }
    }
}
