package egovframework.let.co.master.customer.service.impl;

import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.egovframe.rte.fdl.idgnr.EgovIdGnrService;
import org.postgresql.util.PSQLException;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.co.master.customer.domain.model.CustomerInfoSaveRequestVO;
import egovframework.let.co.master.customer.domain.model.CustomerInfoSearchCondition;
import egovframework.let.co.master.customer.domain.model.CustomerInfoVO;
import egovframework.let.co.master.customer.domain.repository.CustomerInfoDAO;
import egovframework.let.co.master.customer.service.CustomerInfoService;
import egovframework.let.co.master.customer.service.HeadquartersCompanySyncService;
import egovframework.let.co.master.classification.service.ClassificationSelectionValidator;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

@Service("customerInfoService")
public class CustomerInfoServiceImpl extends EgovAbstractServiceImpl implements CustomerInfoService {

    private static final int MAX_GENERATED_CODE_ATTEMPTS = 10;
    private static final String GENERATED_CODE_PATTERN = "[0-9]{6}";

    private final CustomerInfoDAO customerInfoDAO;
    private final EgovIdGnrService customerCodeIdGnrService;
    private static final String DEFAULT_COUNTRY_CODE = "KOR";
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    private final ClassificationSelectionValidator classifications;
    private final HeadquartersCompanySyncService headquarters;
    private final SystemChangeHistoryService changeHistory;

    public CustomerInfoServiceImpl(
            CustomerInfoDAO customerInfoDAO,
            @Qualifier("customerCodeIdGnrService") EgovIdGnrService customerCodeIdGnrService,
            ClassificationSelectionValidator classifications,
            HeadquartersCompanySyncService headquarters,
            SystemChangeHistoryService changeHistory) {
        this.customerInfoDAO = customerInfoDAO;
        this.customerCodeIdGnrService = customerCodeIdGnrService;
        this.classifications = classifications;
        this.headquarters = headquarters;
        this.changeHistory = changeHistory;
    }

    @Override
    public List<CustomerInfoVO> listCustomers(Long tenantId) throws Exception {
        validateTenantId(tenantId);
        return customerInfoDAO.selectCustomerList(tenantId);
    }

    @Override
    public List<CustomerInfoVO> listCustomers(
            Long tenantId,
            CustomerInfoSearchCondition condition) throws Exception {
        validateTenantId(tenantId);
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        if (condition != null) {
            putSearchValue(params, "keyword", condition.getKeyword());
            putSearchValue(params, "presidentName", condition.getPresidentName());
            putSearchValue(params, "businessNo", condition.getBusinessNo());
            putSearchValue(params, "juridNo", condition.getJuridNo());
            putSearchValue(params, "businessStatus1", condition.getBusinessStatus1());
            putSearchValue(params, "businessItem1", condition.getBusinessItem1());
            putSearchValue(params, "countryCode", condition.getCountryCode());
            putSearchValue(params, "salesManagerName", condition.getSalesManagerName());
            if (condition.getBusinessKind1() != null) {
                params.put("businessKind1", condition.getBusinessKind1());
            }
            if (condition.getBusinessKind2() != null) {
                params.put("businessKind2", condition.getBusinessKind2());
            }
            putSearchValue(params, "useAt", normalizeSearchUseAt(condition.getUseAt()));
        }
        return customerInfoDAO.selectCustomerList(params);
    }

    private void putSearchValue(Map<String, Object> params, String key, String value) {
        if (StringUtils.hasText(value)) {
            params.put(key, value.trim());
        }
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public CustomerInfoVO createCustomer(
            Long tenantId,
            Long currentUserId,
            CustomerInfoSaveRequestVO payload) throws Exception {
        validateTenantId(tenantId);
        validatePayload(payload);
        Long headquartersId = headquarters.lockHeadquartersClassification(tenantId);
        classifications.partner(tenantId, payload.getBusinessKind1(), payload.getBusinessKind2(), null, null);
        String customerName = requireCustomerName(payload.getCustomerName());
        String useAt = normalizeUseAt(payload.getUseAt(), true);
        boolean headquartersRow = isHeadquarters(headquartersId, payload.getBusinessKind1());
        if (headquartersRow) {
            requireHeadquartersUsable(useAt);
            headquarters.requireNoOtherHeadquarters(tenantId, headquartersId, null);
        }
        ensureCustomerNameAvailable(tenantId, customerName, null);
        ensureBusinessNoAvailable(tenantId, payload.getBusinessNo(), null);
        String customerCode = resolveCustomerCode(tenantId);

        Map<String, Object> params = buildSaveParams(
                tenantId, currentUserId, customerCode, customerName, useAt, payload);
        params.put("countryCode", StringUtils.hasText(payload.getCountryCode())
                ? payload.getCountryCode().trim() : DEFAULT_COUNTRY_CODE);
        params.put("businessKind1", payload.getBusinessKind1());
        params.put("businessKind2", payload.getBusinessKind2());
        Long customerId;
        try {
            customerId = customerInfoDAO.insertCustomer(params);
        } catch (DuplicateKeyException ex) {
            throw duplicateSaveError(ex);
        }
        if (customerId == null) {
            throw new IllegalStateException("거래처 등록 결과를 확인할 수 없습니다.");
        }
        CustomerInfoVO saved = findByIdOrThrow(tenantId, customerId);
        if (headquartersRow) {
            headquarters.linkFirstTime(tenantId, currentUserId, saved);
            saved = findByIdOrThrow(tenantId, customerId);
        }
        changeHistory.recordCreate(ChangeDoc.CUSTOMER, tenantId, headquarters.historyUser(tenantId, currentUserId),
                customerId, saved.getCustomerCode(), saved);
        return saved;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public CustomerInfoVO updateCustomer(
            Long tenantId,
            Long currentUserId,
            Long customerId,
            CustomerInfoSaveRequestVO payload) throws Exception {
        validateTenantId(tenantId);
        if (customerId == null) {
            throw new IllegalArgumentException("거래처 ID가 필요합니다.");
        }
        validatePayload(payload);
        Long headquartersId = headquarters.lockHeadquartersClassification(tenantId);
        CustomerInfoVO existing = findByIdOrThrow(tenantId, customerId);
        Long first = payload.isBusinessKind1Provided() ? payload.getBusinessKind1() : existing.getBusinessKind1();
        Long second = payload.isBusinessKind2Provided() ? payload.getBusinessKind2() : existing.getBusinessKind2();
        classifications.partner(tenantId, first, second, existing.getBusinessKind1(), existing.getBusinessKind2());
        String customerName = requireCustomerName(payload.getCustomerName());
        String useAt = normalizeUseAt(payload.getUseAt(), false);
        boolean headquartersRow = isHeadquarters(headquartersId, first);
        boolean wasHeadquarters = isHeadquarters(headquartersId, existing.getBusinessKind1());
        if (headquartersRow) {
            requireHeadquartersUsable(useAt);
            headquarters.requireNoOtherHeadquarters(tenantId, headquartersId, customerId);
        }
        ensureCustomerNameAvailable(tenantId, customerName, customerId);
        ensureBusinessNoAvailable(tenantId, payload.getBusinessNo(), customerId);
        Map<String, Object> params = buildSaveParams(
                tenantId, currentUserId, null, customerName, useAt, payload);
        params.put("customerId", customerId);
        params.put("businessKind1", first);
        params.put("businessKind2", second);
        int updatedRows;
        try {
            updatedRows = customerInfoDAO.updateCustomer(params);
        } catch (DuplicateKeyException ex) {
            throw duplicateSaveError(ex);
        }
        if (updatedRows == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "거래처를 찾을 수 없습니다.");
        }
        CustomerInfoVO saved = findByIdOrThrow(tenantId, customerId);
        if (headquartersRow && wasHeadquarters) {
            headquarters.pushToCompany(tenantId, saved);
        } else if (headquartersRow) {
            headquarters.linkFirstTime(tenantId, currentUserId, saved);
            saved = findByIdOrThrow(tenantId, customerId);
        }
        changeHistory.recordUpdate(ChangeDoc.CUSTOMER, tenantId, headquarters.historyUser(tenantId, currentUserId),
                customerId, saved.getCustomerCode(), existing, saved);
        return saved;
    }

    private boolean isHeadquarters(Long headquartersId, Long businessKind1) {
        return headquartersId != null && headquartersId.equals(businessKind1);
    }

    private void requireHeadquartersUsable(String useAt) {
        if (!"Y".equals(useAt)) {
            throw new IllegalArgumentException("본사 거래처는 미사용으로 바꿀 수 없습니다.");
        }
    }

    private Map<String, Object> buildSaveParams(
            Long tenantId,
            Long currentUserId,
            String customerCode,
            String customerName,
            String useAt,
            CustomerInfoSaveRequestVO payload) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        if (customerCode != null) {
            params.put("customerCode", customerCode);
        }
        params.put("customerName", customerName);
        params.put("custNameAbbr", normalizeText(payload.getCustNameAbbr()));
        params.put("presidentName", normalizeText(payload.getPresidentName()));
        params.put("businessNo", normalizeText(payload.getBusinessNo()));
        params.put("juridNo", normalizeText(payload.getJuridNo()));
        params.put("businessStatus1", normalizeText(payload.getBusinessStatus1()));
        params.put("businessItem1", normalizeText(payload.getBusinessItem1()));
        params.put("custNameEng", requireMaxLength("거래처명(영문)", normalizeText(payload.getCustNameEng()), 200));
        params.put("countryCode", requireMaxLength("국가", normalizeText(payload.getCountryCode()), 6));
        params.put("postCode", normalizeText(payload.getPostCode()));
        params.put("address", normalizeText(payload.getAddress()));
        params.put("addressDetail", requireMaxLength("상세주소", normalizeText(payload.getAddressDetail()), 200));
        params.put("addressEng", requireMaxLength("영문주소", normalizeText(payload.getAddressEng()), 300));
        params.put("telephoneNo", normalizeText(payload.getTelephoneNo()));
        params.put("telephoneNo2", requireMaxLength("전화번호2", normalizeText(payload.getTelephoneNo2()), 50));
        params.put("facsimileNo", normalizeText(payload.getFacsimileNo()));
        params.put("emailAddress", normalizeEmail("이메일", payload.getEmailAddress()));
        params.put("taxInvoiceEmail", normalizeEmail("세금계산서이메일", payload.getTaxInvoiceEmail()));
        params.put("salesManagerUserId", requireSalesManager(tenantId, payload.getSalesManagerUserId()));
        params.put("custMemo", normalizeText(payload.getCustMemo()));
        params.put("useAt", useAt);
        params.put("createdBy", currentUserId);
        params.put("updatedBy", currentUserId);
        return params;
    }

    private String resolveCustomerCode(Long tenantId) throws Exception {
        for (int attempt = 0; attempt < MAX_GENERATED_CODE_ATTEMPTS; attempt++) {
            String generatedCode = customerCodeIdGnrService.getNextStringId();
            validateGeneratedCode(generatedCode);
            if (findCustomerIdByCode(tenantId, generatedCode, null) == null) {
                return generatedCode;
            }
        }
        throw new IllegalArgumentException("거래처 코드를 생성할 수 없습니다. 잠시 후 다시 시도해 주세요.");
    }

    private void validateGeneratedCode(String code) {
        if (code == null || !code.matches(GENERATED_CODE_PATTERN)) {
            throw new IllegalArgumentException("거래처 코드 채번이 6자리 범위를 초과했습니다.");
        }
        int value = Integer.parseInt(code);
        if (value < 1 || value > 999999) {
            throw new IllegalArgumentException("거래처 코드 채번이 6자리 범위를 초과했습니다.");
        }
    }

    private void ensureCustomerNameAvailable(
            Long tenantId,
            String customerName,
            Long excludeCustomerId) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("customerName", customerName);
        params.put("excludeCustomerId", excludeCustomerId);
        if (customerInfoDAO.selectCustomerIdByName(params) != null) {
            throw new IllegalArgumentException("이미 사용 중인 거래처명입니다.");
        }
    }

    private void ensureBusinessNoAvailable(
            Long tenantId,
            String businessNo,
            Long excludeCustomerId) throws Exception {
        if (businessNo == null) {
            return;
        }
        String digits = businessNo.replaceAll("[^0-9]", "");
        if (digits.isEmpty()) {
            return;
        }
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("businessNo", digits);
        params.put("excludeCustomerId", excludeCustomerId);
        if (customerInfoDAO.selectCustomerIdByBusinessNo(params) != null) {
            throw new IllegalArgumentException("이미 사용 중인 사업자번호입니다.");
        }
    }

    private Long findCustomerIdByCode(
            Long tenantId,
            String customerCode,
            Long excludeCustomerId) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("customerCode", customerCode);
        params.put("excludeCustomerId", excludeCustomerId);
        return customerInfoDAO.selectCustomerIdByCode(params);
    }

    private CustomerInfoVO findByIdOrThrow(Long tenantId, Long customerId) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("customerId", customerId);
        CustomerInfoVO customer = customerInfoDAO.selectCustomerById(params);
        if (customer == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "거래처를 찾을 수 없습니다.");
        }
        return customer;
    }

    private String requireCustomerName(String customerName) {
        if (!StringUtils.hasText(customerName)) {
            throw new IllegalArgumentException("거래처명은 필수입니다.");
        }
        return customerName.trim();
    }

    private String normalizeUseAt(String useAt, boolean allowDefault) {
        if (!StringUtils.hasText(useAt)) {
            if (allowDefault) {
                return "Y";
            }
            throw new IllegalArgumentException("사용 여부는 Y 또는 N이어야 합니다.");
        }
        String normalized = useAt.trim().toUpperCase(Locale.ROOT);
        if (!"Y".equals(normalized) && !"N".equals(normalized)) {
            throw new IllegalArgumentException("사용 여부는 Y 또는 N이어야 합니다.");
        }
        return normalized;
    }

    private String normalizeSearchUseAt(String useAt) {
        if (!StringUtils.hasText(useAt)) {
            return null;
        }
        return normalizeUseAt(useAt, false);
    }

    private String normalizeFilter(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }

    private String normalizeText(String value) {
        return normalizeFilter(value);
    }

    private String requireMaxLength(String label, String value, int maxLength) {
        if (value != null && value.codePointCount(0, value.length()) > maxLength) {
            throw new IllegalArgumentException(label + "은(는) " + maxLength + "자 이하여야 합니다.");
        }
        return value;
    }

    private String normalizeEmail(String label, String value) {
        String email = requireMaxLength(label, normalizeText(value), 100);
        if (email != null && !EMAIL_PATTERN.matcher(email).matches()) {
            throw new IllegalArgumentException(label + " 형식이 올바르지 않습니다.");
        }
        return email;
    }

    private Long requireSalesManager(Long tenantId, Long userId) throws Exception {
        if (userId == null) {
            return null;
        }
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("userId", userId);
        if (customerInfoDAO.selectUserIdInTenant(params) == null) {
            throw new IllegalArgumentException("영업담당자로 선택할 수 없는 사원입니다.");
        }
        return userId;
    }

    private void validatePayload(CustomerInfoSaveRequestVO payload) {
        if (payload == null) {
            throw new IllegalArgumentException("저장 요청이 비어 있습니다.");
        }
    }

    private void validateTenantId(Long tenantId) {
        if (tenantId == null) {
            throw new IllegalArgumentException("테넌트 정보가 없습니다.");
        }
    }

    private IllegalArgumentException duplicateCodeError() {
        return new IllegalArgumentException("이미 사용 중인 거래처 코드입니다.");
    }

    private IllegalArgumentException duplicateSaveError(DuplicateKeyException error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (!(cause instanceof PSQLException)) {
                continue;
            }
            PSQLException postgresError = (PSQLException) cause;
            if (postgresError.getServerErrorMessage() == null) {
                continue;
            }
            String constraint = postgresError.getServerErrorMessage().getConstraint();
            if ("uq_tb_customer_info_tenant_name".equals(constraint)) {
                return new IllegalArgumentException("이미 사용 중인 거래처명입니다.", error);
            }
            if ("uq_tb_customer_info_tenant_business_no".equals(constraint)) {
                return new IllegalArgumentException("이미 사용 중인 사업자번호입니다.", error);
            }
        }
        return duplicateCodeError();
    }
}
