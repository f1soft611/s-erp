package egovframework.let.co.master.material.service.impl;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.egovframe.rte.fdl.idgnr.EgovIdGnrService;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;
import egovframework.com.cmm.DecimalColumnContract;
import egovframework.let.co.master.material.domain.model.MaterialInfoVO;
import egovframework.let.co.master.material.domain.model.MaterialInfoOptionVO;
import egovframework.let.co.master.material.domain.model.MaterialInfoSaveRequestVO;
import egovframework.let.co.master.material.domain.model.MaterialInfoSearchCondition;
import egovframework.let.co.master.material.domain.repository.MaterialInfoDAO;
import egovframework.let.co.master.material.service.MaterialInfoService;
import egovframework.let.co.master.classification.service.ClassificationSelectionValidator;
import egovframework.com.cmm.DecimalPolicy;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.policies.service.SystemPolicyService;

@Service("materialInfoService")
public class MaterialInfoServiceImpl extends EgovAbstractServiceImpl implements MaterialInfoService {
    private static final Set<String> EXPIRY_STATUSES = Collections.unmodifiableSet(
            new HashSet<>(Arrays.asList("NONE", "DAY", "MONTH", "YEAR")));
    /** 상위·하위 관계를 맺을 수 있는 품목계정: 반제품, 제품, 상품. */
    private static final Set<String> HIERARCHY_TYPES = Collections.unmodifiableSet(
            new HashSet<>(Arrays.asList("SEMI", "PRODUCT", "GOODS")));
    /** 상위 품목이 될 수 있는 계정: 반제품만. */
    private static final String PARENT_TYPE = "SEMI";
    /** 품목구분(MATERIAL_DIVISION) 전체 값. */
    private static final Set<String> MATERIAL_DIVISIONS = Collections.unmodifiableSet(
            new HashSet<>(Arrays.asList("GROUP", "SPEC", "SET", "ETC")));
    /** 품목계정=SEMI(반제품)에서 허용하는 품목구분. */
    private static final Set<String> SEMI_DIVISIONS = Collections.unmodifiableSet(
            new HashSet<>(Arrays.asList("GROUP", "ETC")));
    /** 품목계정=PRODUCT(제품)에서 허용하는 품목구분. */
    private static final Set<String> PRODUCT_DIVISIONS = Collections.unmodifiableSet(
            new HashSet<>(Arrays.asList("SPEC", "SET", "ETC")));
    /** 품목구분 입력이 필수인 품목계정: 반제품, 제품. */
    private static final Set<String> DIVISION_REQUIRED_TYPES = Collections.unmodifiableSet(
            new HashSet<>(Arrays.asList("SEMI", "PRODUCT")));
    private final MaterialInfoDAO dao;
    private final EgovIdGnrService generator;
    private final ClassificationSelectionValidator classifications;
    private final SystemPolicyService systemPolicyService;
    private final SystemChangeHistoryService changeHistory;

    public MaterialInfoServiceImpl(MaterialInfoDAO dao,
            @Qualifier("materialCodeIdGnrService") EgovIdGnrService generator,
            ClassificationSelectionValidator classifications, SystemPolicyService systemPolicyService,
            SystemChangeHistoryService changeHistory) {
        this.systemPolicyService = systemPolicyService;
        this.changeHistory = changeHistory;
        this.dao = dao;
        this.generator = generator;
        this.classifications = classifications;
    }

    private Map<String, Object> tenantParams(Long tenantId) {
        if (tenantId == null || tenantId <= 0) throw new IllegalArgumentException("테넌트 정보가 필요합니다.");
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        return params;
    }

    @Override
    public List<MaterialInfoVO> listMaterials(Long tenantId, MaterialInfoSearchCondition c) throws Exception {
        Map<String, Object> p = tenantParams(tenantId);
        if (c != null) {
            putSearch(p, "keyword", c.getKeyword());
            putSearch(p, "materialSpec", c.getMaterialSpec());
            putSearch(p, "materialTypeCode", c.getMaterialTypeCode());
            putSearch(p, "matCataType", c.getMatCataType());
            putSearch(p, "customerCode", c.getCustomerCode());
            putSearch(p, "warehouseCode", c.getWarehouseCode());
            putSearch(p, "itemBarcode", c.getItemBarcode());
            putSearch(p, "materialKind", c.getMaterialKind());
            putSearch(p, "storeMethod", c.getStoreMethod());
            if (StringUtils.hasText(c.getExpiryedStatus())) {
                p.put("expiryedStatus", expiryStatus(c.getExpiryedStatus()));
            }
            if (StringUtils.hasText(c.getUseAt())) {
                p.put("useAt", useAt(c.getUseAt(), null));
            }
        }
        List<MaterialInfoVO> rows = dao.selectMaterialList(p);
        return c != null && c.isIncludeAncestors() ? withAncestors(tenantId, rows) : rows;
    }

    /**
     * 조건에 맞는 품목에 덧붙여 돌려준다: 결과에 없는 상위 품목(품군)과, 조건에 맞는 품군의 품규 중 결과에 없는 것.
     * 덧붙인 행은 contextOnly로 표시하고 전체를 코드 순으로 정렬한다.
     */
    private List<MaterialInfoVO> withAncestors(Long tenantId, List<MaterialInfoVO> rows) throws Exception {
        if (rows == null || rows.isEmpty()) return rows;
        Set<Long> present = new HashSet<>();
        for (MaterialInfoVO row : rows) present.add(row.getMaterialId());
        Set<Long> missingParents = new LinkedHashSet<>();
        Set<Long> parentIds = new LinkedHashSet<>();
        for (MaterialInfoVO row : rows) {
            Long parentId = row.getParentMaterialId();
            if (parentId != null && !present.contains(parentId)) missingParents.add(parentId);
            if ("Y".equals(row.getParentAt())) parentIds.add(row.getMaterialId());
        }
        List<MaterialInfoVO> added = new ArrayList<>();
        if (!missingParents.isEmpty()) {
            Map<String, Object> params = tenantParams(tenantId);
            params.put("materialIds", new ArrayList<>(missingParents));
            List<MaterialInfoVO> parents = dao.selectMaterialsByIds(params);
            if (parents != null) added.addAll(parents);
        }
        if (!parentIds.isEmpty()) {
            Map<String, Object> params = tenantParams(tenantId);
            params.put("parentIds", new ArrayList<>(parentIds));
            List<MaterialInfoVO> children = dao.selectChildrenByParentIds(params);
            if (children != null) {
                for (MaterialInfoVO child : children) {
                    if (!present.contains(child.getMaterialId())) added.add(child);
                }
            }
        }
        if (added.isEmpty()) return rows;
        List<MaterialInfoVO> merged = new ArrayList<>(rows);
        for (MaterialInfoVO extra : added) {
            extra.setContextOnly(true);
            merged.add(extra);
        }
        Collections.sort(merged, new Comparator<MaterialInfoVO>() {
            @Override
            public int compare(MaterialInfoVO left, MaterialInfoVO right) {
                int byCode = nullSafe(left.getMaterialCode()).compareTo(nullSafe(right.getMaterialCode()));
                if (byCode != 0) return byCode;
                long leftId = left.getMaterialId() == null ? 0L : left.getMaterialId();
                long rightId = right.getMaterialId() == null ? 0L : right.getMaterialId();
                return leftId < rightId ? -1 : (leftId == rightId ? 0 : 1);
            }
        });
        return merged;
    }

    private static String nullSafe(String value) {
        return value == null ? "" : value;
    }

    @Override
    public List<MaterialInfoOptionVO> listOptions(Long tenantId) throws Exception {
        Map<String, Object> params = tenantParams(tenantId);
        List<MaterialInfoOptionVO> options = new ArrayList<>();
        List<MaterialInfoOptionVO> codes = dao.selectMaterialOptions(params);
        if (codes != null) options.addAll(codes);
        List<MaterialInfoOptionVO> warehouses = dao.selectWarehouseOptions(params);
        if (warehouses != null) options.addAll(warehouses);
        return options;
    }

    private void putSearch(Map<String, Object> params, String field, String value) {
        if (StringUtils.hasText(value)) params.put(field, value.trim());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public MaterialInfoVO createMaterial(Long tenantId, String actor, MaterialInfoSaveRequestVO payload) throws Exception {
        Map<String, Object> params = saveParams(tenantId, actor, payload);
        classifications.item(tenantId, payload.getItemClsId(), null);
        params.put("itemClsId", payload.getItemClsId());
        params.put("useAt", useAt(payload.getUseAt(), "Y"));
        validateCustomer(tenantId, (String) params.get("customerCode"), null);
        params.put("parentMaterialId", payload.getParentMaterialId());
        if (payload.getParentMaterialId() != null) {
            validateNewParent(tenantId, payload.getParentMaterialId(), (String) params.get("materialTypeCode"));
        }
        params.put("materialCode", resolveCode(tenantId));
        Long id;
        try {
            id = dao.insertMaterial(params);
        } catch (DuplicateKeyException ex) {
            throw duplicateCode();
        }
        if (id == null) throw new IllegalStateException("품목 등록 결과를 확인할 수 없습니다.");
        if (payload.getParentMaterialId() != null) {
            // 부수 변경(상위 품목의 parent_at)이라 상위 품목의 변경 이력은 남기지 않는다. 하위 품목 등록 이력이 이 사건을 기록한다.
            Map<String, Object> parentParams = tenantParams(tenantId);
            parentParams.put("materialId", payload.getParentMaterialId());
            dao.updateParentAt(parentParams);
        }
        MaterialInfoVO created = findById(tenantId, id);
        changeHistory.recordCreate(ChangeDoc.MATERIAL, tenantId, historyUser(tenantId, actor), id, created.getMaterialCode(), created);
        return created;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public MaterialInfoVO updateMaterial(Long tenantId, String actor, Long id, MaterialInfoSaveRequestVO payload) throws Exception {
        Map<String, Object> params = saveParams(tenantId, actor, payload);
        if (id == null || id <= 0) throw new IllegalArgumentException("올바른 품목 ID가 필요합니다.");
        MaterialInfoVO existing = findById(tenantId, id);
        Long itemClsId = payload.isItemClsIdProvided() ? payload.getItemClsId() : existing.getItemClsId();
        classifications.item(tenantId, itemClsId, existing.getItemClsId());
        params.put("itemClsId", itemClsId);
        params.put("materialId", id);
        params.put("useAt", validateHierarchyUpdate(tenantId, id, existing, payload,
                (String) params.get("materialTypeCode"), (String) params.get("materialDivisionCode")));
        validateCustomer(tenantId, (String) params.get("customerCode"), existing.getCustomerCode());
        try {
            if (dao.updateMaterial(params) == 0) throw notFound();
        } catch (DuplicateKeyException ex) {
            throw duplicateCode();
        }
        MaterialInfoVO updated = findById(tenantId, id);
        changeHistory.recordUpdate(ChangeDoc.MATERIAL, tenantId, historyUser(tenantId, actor), id, updated.getMaterialCode(), existing, updated);
        return updated;
    }

    /** 제조사 코드가 비어 있지 않고 기존 값과 달라졌으면 같은 테넌트의 거래처여야 한다. */
    private void validateCustomer(Long tenantId, String customerCode, String currentCode) throws Exception {
        if (!StringUtils.hasText(customerCode)) return;
        if (currentCode != null && customerCode.equals(currentCode.trim())) return;
        Map<String, Object> params = tenantParams(tenantId);
        params.put("customerCode", customerCode);
        if (dao.selectCustomerNameByCode(params) == null) {
            throw new IllegalArgumentException("제조사(거래처)를 찾을 수 없습니다.");
        }
    }

    /** 사용 여부 값을 검증한다. 비어 있으면 defaultValue(없으면 null)를 돌려준다. */
    private String useAt(String raw, String defaultValue) {
        if (!StringUtils.hasText(raw)) return defaultValue;
        String value = raw.trim();
        if (!"Y".equals(value) && !"N".equals(value)) throw new IllegalArgumentException("사용 여부는 Y 또는 N이어야 합니다.");
        return value;
    }

    private static boolean isHierarchyType(String materialTypeCode) {
        return materialTypeCode != null && HIERARCHY_TYPES.contains(materialTypeCode.trim());
    }

    private static boolean isParentType(String materialTypeCode) {
        return materialTypeCode != null && PARENT_TYPE.equals(materialTypeCode.trim());
    }

    /** 품목구분이 품목계정과 맞는지 검증하고 저장할 값을 돌려준다. */
    private String validateMaterialDivision(String materialTypeCode, String rawDivision) {
        String type = materialTypeCode == null ? "" : materialTypeCode.trim();
        String division = StringUtils.hasText(rawDivision) ? rawDivision.trim() : "";
        if (!division.isEmpty() && !MATERIAL_DIVISIONS.contains(division)) {
            throw new IllegalArgumentException("품목구분은 GROUP/SPEC/SET/ETC 중 하나여야 합니다.");
        }
        if (DIVISION_REQUIRED_TYPES.contains(type)) {
            if (division.isEmpty()) throw new IllegalArgumentException("품목구분은 필수입니다.");
            if ("SEMI".equals(type) && !SEMI_DIVISIONS.contains(division)) {
                throw new IllegalArgumentException("반제품의 품목구분은 품군 또는 기타만 가능합니다.");
            }
            if ("PRODUCT".equals(type) && !PRODUCT_DIVISIONS.contains(division)) {
                throw new IllegalArgumentException("제품의 품목구분은 품규·셋트·기타만 가능합니다.");
            }
        } else if (!division.isEmpty() && !"ETC".equals(division)) {
            throw new IllegalArgumentException("이 품목계정에는 기타 외의 품목구분을 지정할 수 없습니다.");
        }
        return division;
    }

    private static boolean isUsed(MaterialInfoVO material) {
        return material.getUseAt() == null || "Y".equals(material.getUseAt());
    }

    private MaterialInfoVO findOrNull(Long tenantId, Long id) throws Exception {
        Map<String, Object> params = tenantParams(tenantId);
        params.put("materialId", id);
        return dao.selectMaterialById(params);
    }

    private void validateNewParent(Long tenantId, Long parentId, String childType) throws Exception {
        if (parentId <= 0) throw new IllegalArgumentException("올바른 품군 ID가 필요합니다.");
        MaterialInfoVO parent = findOrNull(tenantId, parentId);
        if (parent == null) throw new IllegalArgumentException("품군을 찾을 수 없습니다.");
        if (parent.getParentMaterialId() != null) {
            throw new IllegalArgumentException("품규 아래에는 품규를 둘 수 없습니다.");
        }
        if (!isParentType(parent.getMaterialTypeCode())) {
            throw new IllegalArgumentException("품군은 반제품만 가능합니다.");
        }
        if (!"GROUP".equals(parent.getMaterialDivisionCode())) {
            throw new IllegalArgumentException("품목구분이 품군인 반제품만 상위 품목(품군)으로 지정할 수 있습니다.");
        }
        if (!isHierarchyType(childType)) {
            throw new IllegalArgumentException("품규는 반제품·제품·상품만 가능합니다.");
        }
        if (!isUsed(parent)) throw new IllegalArgumentException("미사용 품군 아래에는 품규를 등록할 수 없습니다.");
    }

    /** 수정 시 상위·하위 규칙을 검사하고 저장할 사용 여부를 돌려준다. */
    private String validateHierarchyUpdate(Long tenantId, Long id, MaterialInfoVO existing,
            MaterialInfoSaveRequestVO payload, String materialTypeCode, String materialDivisionCode) throws Exception {
        if (payload.isParentMaterialIdProvided()
                && !Objects.equals(payload.getParentMaterialId(), existing.getParentMaterialId())) {
            throw new IllegalArgumentException("품군은 변경할 수 없습니다.");
        }
        boolean hasParent = existing.getParentMaterialId() != null;
        boolean hasChildren = existing.getChildCount() != null && existing.getChildCount() > 0;
        if (hasChildren && !isParentType(materialTypeCode)) {
            throw new IllegalArgumentException("품규가 있는 품군의 계정은 반제품이어야 합니다.");
        }
        if (hasChildren && !"GROUP".equals(materialDivisionCode)) {
            throw new IllegalArgumentException("품규가 있는 품군의 품목구분은 품군이어야 합니다.");
        }
        if (hasParent && !isHierarchyType(materialTypeCode)) {
            throw new IllegalArgumentException("품규의 계정은 반제품·제품·상품만 선택할 수 있습니다.");
        }
        boolean wasUsed = isUsed(existing);
        String useAt = useAt(payload.getUseAt(), wasUsed ? "Y" : "N");
        if ("N".equals(useAt) && wasUsed) {
            Map<String, Object> params = tenantParams(tenantId);
            params.put("materialId", id);
            Long activeChildren = dao.selectActiveChildCount(params);
            if (activeChildren != null && activeChildren > 0) {
                throw new IllegalArgumentException("사용 중인 품규가 있는 품군은 미사용으로 바꿀 수 없습니다.");
            }
        }
        if ("Y".equals(useAt) && !wasUsed && hasParent) {
            MaterialInfoVO parent = findOrNull(tenantId, existing.getParentMaterialId());
            if (parent != null && !isUsed(parent)) {
                throw new IllegalArgumentException("미사용 품군의 품규는 사용으로 바꿀 수 없습니다.");
            }
        }
        return useAt;
    }

    private MaterialInfoVO findById(Long tenantId, Long id) throws Exception {
        Map<String, Object> params = tenantParams(tenantId);
        params.put("materialId", id);
        MaterialInfoVO row = dao.selectMaterialById(params);
        if (row == null) throw notFound();
        return row;
    }

    private ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "품목을 찾을 수 없습니다.");
    }

    private IllegalArgumentException duplicateCode() {
        return new IllegalArgumentException("이미 사용 중인 품목코드입니다.");
    }

    private String resolveCode(Long tenantId) throws Exception {
        for (int attempt = 0; attempt < 10; attempt++) {
            String next = generator.getNextStringId();
            if ("000000".equals(next)) {
                throw new IllegalArgumentException("품목코드 IDS 초기화 SQL을 먼저 적용해 주세요.");
            }
            if (next == null || !next.matches("[0-9]{6}")) {
                throw new IllegalArgumentException("품목코드 자동채번 범위(000001~999999)를 초과했습니다.");
            }
            if (!codeExists(tenantId, next, null)) return next;
        }
        throw new IllegalArgumentException("품목코드를 생성할 수 없습니다. 잠시 후 다시 시도해 주세요.");
    }

    private boolean codeExists(Long tenantId, String code, Long excludeId) throws Exception {
        Map<String, Object> params = tenantParams(tenantId);
        params.put("materialCode", code);
        params.put("excludeMaterialId", excludeId);
        return dao.selectMaterialIdByCode(params) != null;
    }

    private String expiryStatus(String value) {
        String result = StringUtils.hasText(value) ? value.trim() : "NONE";
        if (!EXPIRY_STATUSES.contains(result)) throw new IllegalArgumentException("소비기한기준은 NONE/DAY/MONTH/YEAR 중 하나여야 합니다.");
        return result;
    }

    private void putText(Map<String, Object> params, String field, String label, String raw, int max, boolean required) {
        String value = raw == null ? "" : raw.trim();
        if (required && value.isEmpty()) throw new IllegalArgumentException(label + "은 필수입니다.");
        if (value.codePointCount(0, value.length()) > max) {
            throw new IllegalArgumentException(label + "은 " + max + "자 이하로 입력해 주세요.");
        }
        params.put(field, value);
    }

    private void requireNonNegative(BigDecimal value, String label) {
        if (value != null && value.signum() < 0) throw new IllegalArgumentException(label + "은 0 이상이어야 합니다.");
    }

    /**
     * PKG수량(박스당수량)은 단위중량 없이도 입력할 수 있다. 세 값이 모두 있을 때만
     * PKG수량 = PKG중량 ÷ 단위중량 정합성을 검증한다(둘 중 한쪽이 다른 쪽의 정책 반올림값이면 일관된 값으로 본다).
     */
    private void validatePackaging(DecimalPolicy decimalPolicy, BigDecimal unitWeight, BigDecimal pkgWeight,
            BigDecimal pkgQty) {
        if (pkgWeight == null || pkgQty == null) return;
        if (unitWeight == null || unitWeight.signum() <= 0) return;
        BigDecimal qtyFromWeight = decimalPolicy.amount("pkgQty", pkgWeight.divide(unitWeight, 12, RoundingMode.HALF_UP), "PKG수량");
        BigDecimal weightFromQty = decimalPolicy.amount("pkgWeight", pkgQty.multiply(unitWeight), "PKG중량");
        if (qtyFromWeight.compareTo(pkgQty) != 0 && weightFromQty.compareTo(pkgWeight) != 0) {
            throw new IllegalArgumentException("PKG중량·PKG수량이 단위중량과 맞지 않습니다.");
        }
    }

    /** 변경 이력의 변경자는 로그인 코드다(이력관리 화면이 로그인 코드로 이름을 찾는다). 찾지 못하면 actor 를 그대로 쓴다. */
    private String historyUser(Long tenantId, String actor) {
        try {
            Map<String, Object> params = new HashMap<String, Object>();
            params.put("tenantId", tenantId);
            params.put("userId", Long.valueOf(actor));
            String loginCode = dao.selectLoginCodeByUserId(params);
            return StringUtils.hasText(loginCode) ? loginCode : actor;
        } catch (Exception ex) {
            return actor;
        }
    }

    private Map<String, Object> saveParams(Long tenantId, String actor, MaterialInfoSaveRequestVO p) throws Exception {
        Map<String, Object> params = tenantParams(tenantId);
        if (p == null) throw new IllegalArgumentException("품목 저장 요청이 비어 있습니다.");
        putText(params, "materialName", "품목명", p.getMaterialName(), 200, true);
        putText(params, "materialSpec", "품목규격", p.getMaterialSpec(), 100, false);
        putText(params, "materialSpec2", "품목규격2", p.getMaterialSpec2(), 100, false);
        putText(params, "unit", "단위", p.getUnit(), 6, false);
        putText(params, "materialTypeCode", "품목계정코드", p.getMaterialTypeCode(), 14, true);
        params.put("materialDivisionCode",
                validateMaterialDivision(p.getMaterialTypeCode(), p.getMaterialDivisionCode()));
        putText(params, "customerCode", "제조사 코드", p.getCustomerCode(), 10, false);
        putText(params, "warehouseCode", "창고코드", p.getWarehouseCode(), 10, false);
        putText(params, "etc", "비고", p.getEtc(), 100, false);
        putText(params, "matCataType", "품목분류", p.getMatCataType(), 10, false);
        putText(params, "location", "위치정보", p.getLocation(), 1000, false);
        putText(params, "materialQuality", "품목재질", p.getMaterialQuality(), 6, false);
        putText(params, "boxTypeCode", "박스종류", p.getBoxTypeCode(), 10, false);
        putText(params, "itemBarcode", "품목바코드", p.getItemBarcode(), 20, false);
        putText(params, "materialNo", "품목번호", p.getMaterialNo(), 20, false);
        putText(params, "materialKind", "품목유형", p.getMaterialKind(), 50, false);
        putText(params, "storeMethod", "보관방법", p.getStoreMethod(), 50, false);
        putText(params, "kfdaReportNo", "품목보고번호", p.getKfdaReportNo(), 20, false);
        putText(params, "createdBy", "등록자", actor, 10, true);
        putText(params, "updatedBy", "수정자", actor, 10, true);
        DecimalPolicy decimalPolicy = DecimalPolicy.forModule("COMMON",
                systemPolicyService.getGridDecimals(tenantId), DecimalColumnContract.forDocument("co.material"));
        if (p.getSafeInvoice() != null && !Double.isFinite(p.getSafeInvoice())) {
            throw new IllegalArgumentException("안전재고는 유한한 숫자여야 합니다.");
        }
        requireNonNegative(p.getMaterialWeight(), "단위중량");
        requireNonNegative(p.getPkgWeight(), "PKG중량");
        requireNonNegative(p.getPkgQty(), "PKG수량");
        requireNonNegative(p.getPlateQty(), "판당수량");
        Integer legacyInnerQty = p.getLegacyInnerQty();
        if (legacyInnerQty != null && legacyInnerQty < 0) {
            throw new IllegalArgumentException("내입수량(구)은 0 이상이어야 합니다.");
        }
        Double safeInvoice = p.getSafeInvoice() == null ? null : Double.valueOf(decimalPolicy
                .input("safeInvoice", new java.math.BigDecimal(p.getSafeInvoice().toString()), "안전재고").doubleValue());
        BigDecimal materialWeight = p.getMaterialWeight() == null ? null
                : decimalPolicy.input("materialWeight", p.getMaterialWeight(), "단위중량");
        BigDecimal pkgWeight = p.getPkgWeight() == null ? null
                : decimalPolicy.input("pkgWeight", p.getPkgWeight(), "PKG중량");
        BigDecimal pkgQty = p.getPkgQty() == null ? null
                : decimalPolicy.input("pkgQty", p.getPkgQty(), "PKG수량");
        BigDecimal plateQty = p.getPlateQty() == null ? null
                : decimalPolicy.input("plateQty", p.getPlateQty(), "판당수량");
        validatePackaging(decimalPolicy, materialWeight, pkgWeight, pkgQty);
        String expiryStatusValue = expiryStatus(p.getExpiryedStatus());
        Integer expiryCount = p.getExpiryedCount();
        if ("NONE".equals(expiryStatusValue) && expiryCount != null) {
            throw new IllegalArgumentException("소비기한 기준이 없음이면 숫자를 비워 주세요.");
        }
        if (!"NONE".equals(expiryStatusValue)
                && (expiryCount == null || expiryCount <= 0)) {
            throw new IllegalArgumentException("소비기한 숫자는 양의 정수여야 합니다.");
        }
        if (legacyInnerQty != null) {
            decimalPolicy.input("legacyInnerQty", java.math.BigDecimal.valueOf(legacyInnerQty.longValue()), "내입수량(구)");
        }
        params.put("materialWeight", materialWeight);
        params.put("pkgWeight", pkgWeight);
        params.put("pkgQty", pkgQty);
        params.put("plateQty", plateQty);
        params.put("legacyInnerQty", legacyInnerQty);
        params.put("safeInvoice", safeInvoice);
        params.put("expiryedStatus", expiryStatusValue);
        if (expiryCount != null) {
            decimalPolicy.input("expiryedCount", java.math.BigDecimal.valueOf(expiryCount.longValue()), "소비기한 숫자");
        }
        params.put("expiryedCount", expiryCount);
        return params;
    }
}
