package egovframework.let.co.master.material.service.impl;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import egovframework.let.co.master.itempartnerprice.domain.model.ItemPriceLookupVO;
import egovframework.let.co.master.itempartnerprice.service.ItemPriceLookupService;
import egovframework.let.co.master.material.domain.model.MaterialPickerSearchCondition;
import egovframework.let.co.master.material.domain.model.MaterialPickerVO;
import egovframework.let.co.master.material.domain.repository.MaterialPickerDAO;
import egovframework.let.co.master.material.service.MaterialPickerService;

/**
 * 품목 도움창 목록 서비스. 거래처에 단가가 연결된 품목을 먼저 보여 주고, 조회된 품군의 품규를 함께 돌려준다.
 * 단가·연결 여부는 단가 공통 서비스({@link ItemPriceLookupService})로만 조회한다.
 */
@Service("materialPickerService")
public class MaterialPickerServiceImpl implements MaterialPickerService {

    static final int MAX_ROWS = 1000;
    static final int MAX_TYPE_CODES = 20;
    private static final int MAX_KEYWORD_LENGTH = 100;
    private static final Pattern TYPE_CODE = Pattern.compile("^[A-Z0-9_-]{1,14}$");
    private static final String PURCHASE = "매입";
    private static final String SALES = "매출";

    private final MaterialPickerDAO dao;
    private final ItemPriceLookupService priceLookup;

    public MaterialPickerServiceImpl(MaterialPickerDAO dao, ItemPriceLookupService priceLookup) {
        this.dao = dao;
        this.priceLookup = priceLookup;
    }

    @Override
    public List<MaterialPickerVO> listPickerMaterials(Long tenantId, MaterialPickerSearchCondition c) throws Exception {
        if (tenantId == null || tenantId <= 0L) {
            throw new IllegalArgumentException("인증 테넌트 정보가 필요합니다.");
        }
        MaterialPickerSearchCondition condition = c == null ? new MaterialPickerSearchCondition() : c;
        String keyword = keyword(condition.getKeyword());
        List<String> typeCodes = typeCodes(condition.getMaterialTypeCodes());
        Long customerId = customerId(condition.getCustomerId());
        String tradeType = tradeType(condition.getTradeType());
        LocalDate baseDate = baseDate(condition.getBaseDate());

        Set<Long> mappedIds = customerId == null
                ? new LinkedHashSet<Long>() : priceLookup.findMappedMaterialIds(tenantId, customerId, tradeType);
        boolean mappedOnly = customerId != null && !condition.isIncludeAll();
        if (mappedOnly && mappedIds.isEmpty()) {
            return new ArrayList<MaterialPickerVO>();
        }

        Map<String, Object> params = tenantParams(tenantId);
        params.put("keyword", keyword);
        params.put("materialTypeCodes", typeCodes);
        params.put("mappedOnly", mappedOnly);
        params.put("mappedIdCsv", csv(mappedIds));
        params.put("limit", MAX_ROWS);
        params.put("hierarchyOnly", condition.isHierarchyOnly());
        params.put("includeWorkStandard", condition.isIncludeWorkStandard());
        List<MaterialPickerVO> rows = new ArrayList<MaterialPickerVO>();
        List<MaterialPickerVO> found = dao.selectPickerMaterials(params);
        if (found != null) rows.addAll(found);
        if (rows.isEmpty()) {
            return rows;
        }

        Set<Long> present = new HashSet<Long>();
        Set<Long> parentIds = new LinkedHashSet<Long>();
        for (MaterialPickerVO row : rows) {
            row.setRelatedOnly("N");
            row.setParentContextOnly(false);
            present.add(row.getMaterialId());
            if ("Y".equals(row.getParentAt())) parentIds.add(row.getMaterialId());
        }
        if (!parentIds.isEmpty()) {
            Map<String, Object> childParams = tenantParams(tenantId);
            childParams.put("materialTypeCodes", typeCodes);
            childParams.put("parentIds", new ArrayList<Long>(parentIds));
            childParams.put("includeWorkStandard", condition.isIncludeWorkStandard());
            List<MaterialPickerVO> children = dao.selectPickerChildren(childParams);
            if (children != null) {
                for (MaterialPickerVO child : children) {
                    if (present.add(child.getMaterialId())) {
                        child.setRelatedOnly("Y");
                        child.setParentContextOnly(false);
                        rows.add(child);
                    }
                }
            }
        }

        if (condition.isHierarchyOnly() || condition.isIncludeParentContext()) {
            addMissingParents(tenantId, condition.isIncludeWorkStandard(), condition.isIncludeParentContext(), present, rows);
        }

        for (MaterialPickerVO row : rows) {
            row.setMapped(mappedIds.contains(row.getMaterialId()) ? "Y" : "N");
        }
        sort(rows);
        if (rows.size() > MAX_ROWS) {
            rows = new ArrayList<MaterialPickerVO>(rows.subList(0, MAX_ROWS));
        }

        if (customerId != null && tradeType != null) {
            fillPrices(tenantId, tradeType, customerId, baseDate, rows);
        }
        return rows;
    }

    /** 트리가 끊기지 않도록 조회된 품규의 품군 중 목록에 없는 것을 relatedOnly로 덧붙인다. */
    private void addMissingParents(Long tenantId, boolean includeWorkStandard, boolean parentContextOnly, Set<Long> present,
            List<MaterialPickerVO> rows) throws Exception {
        Set<Long> missing = new LinkedHashSet<Long>();
        for (MaterialPickerVO row : rows) {
            Long parentId = row.getParentMaterialId();
            if (parentId != null && !present.contains(parentId)) missing.add(parentId);
        }
        if (missing.isEmpty()) return;
        Map<String, Object> parentParams = tenantParams(tenantId);
        parentParams.put("ids", new ArrayList<Long>(missing));
        parentParams.put("includeWorkStandard", includeWorkStandard);
        List<MaterialPickerVO> parents = dao.selectPickerByIds(parentParams);
        if (parents == null) return;
        for (MaterialPickerVO parent : parents) {
            if (present.add(parent.getMaterialId())) {
                parent.setRelatedOnly("Y");
                parent.setParentContextOnly(parentContextOnly);
                rows.add(parent);
            }
        }
    }

    private void fillPrices(Long tenantId, String tradeType, Long customerId, LocalDate baseDate,
            List<MaterialPickerVO> rows) throws Exception {
        List<Long> ids = new ArrayList<Long>();
        for (MaterialPickerVO row : rows) ids.add(row.getMaterialId());
        Map<Long, ItemPriceLookupVO> prices = priceLookup.findPrices(tenantId, tradeType, customerId, ids, baseDate);
        if (prices == null) return;
        for (MaterialPickerVO row : rows) {
            ItemPriceLookupVO price = prices.get(row.getMaterialId());
            if (price == null) continue;
            row.setUnitPrice(price.getUnitPrice());
            row.setCurrency(price.getCurrency());
            row.setForeignUnitPrice(price.getForeignUnitPrice());
            row.setTaxType(price.getTaxType());
            row.setVatIncludedAt(price.getVatIncludedAt());
        }
    }

    private static void sort(List<MaterialPickerVO> rows) {
        Collections.sort(rows, new Comparator<MaterialPickerVO>() {
            @Override
            public int compare(MaterialPickerVO left, MaterialPickerVO right) {
                int byMapped = ("Y".equals(left.getMapped()) ? 0 : 1) - ("Y".equals(right.getMapped()) ? 0 : 1);
                if (byMapped != 0) return byMapped;
                int byCode = nullSafe(left.getMaterialCode()).compareTo(nullSafe(right.getMaterialCode()));
                if (byCode != 0) return byCode;
                long leftId = left.getMaterialId() == null ? 0L : left.getMaterialId();
                long rightId = right.getMaterialId() == null ? 0L : right.getMaterialId();
                return leftId < rightId ? -1 : (leftId == rightId ? 0 : 1);
            }
        });
    }

    private static String nullSafe(String value) {
        return value == null ? "" : value;
    }

    private static String csv(Set<Long> ids) {
        if (ids == null || ids.isEmpty()) return null;
        StringBuilder text = new StringBuilder();
        for (Long id : ids) {
            if (text.length() > 0) text.append(',');
            text.append(id.longValue());
        }
        return text.toString();
    }

    private static String keyword(String raw) {
        if (!StringUtils.hasText(raw)) return null;
        String value = raw.trim();
        if (value.length() > MAX_KEYWORD_LENGTH) {
            throw new IllegalArgumentException("검색어는 " + MAX_KEYWORD_LENGTH + "자 이하로 입력해 주세요.");
        }
        return value;
    }

    private static List<String> typeCodes(String raw) {
        List<String> codes = new ArrayList<String>();
        if (!StringUtils.hasText(raw)) return codes;
        Set<String> unique = new LinkedHashSet<String>();
        for (String part : raw.split(",")) {
            String code = part.trim();
            if (code.isEmpty()) continue;
            if (!TYPE_CODE.matcher(code).matches()) {
                throw new IllegalArgumentException("품목계정 코드 형식을 확인해 주세요.");
            }
            unique.add(code);
        }
        if (unique.size() > MAX_TYPE_CODES) {
            throw new IllegalArgumentException("품목계정은 최대 " + MAX_TYPE_CODES + "개까지 지정할 수 있습니다.");
        }
        codes.addAll(unique);
        return codes;
    }

    private static Long customerId(String raw) {
        if (!StringUtils.hasText(raw)) return null;
        try {
            long id = Long.parseLong(raw.trim());
            if (id < 1L) throw new NumberFormatException();
            return Long.valueOf(id);
        } catch (NumberFormatException ex) {
            throw new IllegalArgumentException("거래처 ID를 확인해 주세요.");
        }
    }

    private static String tradeType(String raw) {
        if (!StringUtils.hasText(raw)) return null;
        String value = raw.trim();
        if (!PURCHASE.equals(value) && !SALES.equals(value)) {
            throw new IllegalArgumentException("거래구분은 매입 또는 매출이어야 합니다.");
        }
        return value;
    }

    private static LocalDate baseDate(String raw) {
        if (!StringUtils.hasText(raw)) return LocalDate.now();
        try {
            return LocalDate.parse(raw.trim());
        } catch (DateTimeParseException ex) {
            throw new IllegalArgumentException("기준일은 yyyy-MM-dd 형식으로 입력해 주세요.");
        }
    }

    private static Map<String, Object> tenantParams(Long tenantId) {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        return params;
    }
}
