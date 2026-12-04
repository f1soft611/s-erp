package egovframework.let.co.master.customer.service.impl;

import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.co.master.customer.domain.model.CustomerContactSaveRequestVO;
import egovframework.let.co.master.customer.domain.model.CustomerContactVO;
import egovframework.let.co.master.customer.domain.repository.CustomerContactDAO;
import egovframework.let.co.master.customer.domain.repository.CustomerInfoDAO;
import egovframework.let.co.master.customer.service.CustomerContactService;

@Service("customerContactService")
public class CustomerContactServiceImpl extends EgovAbstractServiceImpl implements CustomerContactService {

    /** base64 data URL 기준 방어적 용량 제한(약 5MB). 압축은 클라이언트에서 처리한다. */
    private static final int MAX_CARD_IMAGE_LENGTH = 5 * 1024 * 1024;
    private static final String CARD_IMAGE_PREFIX = "data:image/";
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    private final CustomerContactDAO customerContactDAO;
    private final CustomerInfoDAO customerInfoDAO;

    public CustomerContactServiceImpl(CustomerContactDAO customerContactDAO, CustomerInfoDAO customerInfoDAO) {
        this.customerContactDAO = customerContactDAO;
        this.customerInfoDAO = customerInfoDAO;
    }

    @Override
    public List<CustomerContactVO> listContacts(Long tenantId, Long customerId) throws Exception {
        validateTenantId(tenantId);
        requireCustomerFound(tenantId, requireId(customerId, "거래처"));
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("customerId", customerId);
        return customerContactDAO.selectContactList(params);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public CustomerContactVO createContact(
            Long tenantId, Long currentUserId, Long customerId,
            CustomerContactSaveRequestVO payload) throws Exception {
        validateTenantId(tenantId);
        requireCustomerFound(tenantId, requireId(customerId, "거래처"));
        validatePayload(payload);
        Map<String, Object> params = buildSaveParams(tenantId, customerId, currentUserId, payload, true);
        Long contactId = customerContactDAO.insertContact(params);
        if (contactId == null) {
            throw new IllegalStateException("거래처담당자 등록 결과를 확인할 수 없습니다.");
        }
        return findByIdOrThrow(tenantId, customerId, contactId);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public CustomerContactVO updateContact(
            Long tenantId, Long currentUserId, Long customerId, Long contactId,
            CustomerContactSaveRequestVO payload) throws Exception {
        validateTenantId(tenantId);
        requireCustomerFound(tenantId, requireId(customerId, "거래처"));
        requireId(contactId, "거래처담당자");
        validatePayload(payload);
        Map<String, Object> params = buildSaveParams(tenantId, customerId, currentUserId, payload, false);
        params.put("contactId", contactId);
        int updatedRows = customerContactDAO.updateContact(params);
        if (updatedRows == 0) {
            throw contactNotFound();
        }
        return findByIdOrThrow(tenantId, customerId, contactId);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void deleteContact(Long tenantId, Long customerId, Long contactId) throws Exception {
        validateTenantId(tenantId);
        requireCustomerFound(tenantId, requireId(customerId, "거래처"));
        requireId(contactId, "거래처담당자");
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("customerId", customerId);
        params.put("contactId", contactId);
        int deletedRows = customerContactDAO.deleteContact(params);
        if (deletedRows == 0) {
            throw contactNotFound();
        }
    }

    private Map<String, Object> buildSaveParams(
            Long tenantId, Long customerId, Long currentUserId,
            CustomerContactSaveRequestVO payload, boolean isInsert) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("customerId", customerId);
        params.put("useAt", normalizeUseAt(payload.getUseAt(), isInsert));
        params.put("contactName", requireMaxLength("거래처담당자명", requireContactName(payload.getContactName()), 100));
        params.put("gender", requireGender(payload.getGender()));
        params.put("positionTitle", requireMaxLength("직함", normalizeText(payload.getPositionTitle()), 100));
        params.put("dutyType", requireMaxLength("담당구분", normalizeText(payload.getDutyType()), 100));
        params.put("deptPosition", requireMaxLength("소속및직위", normalizeText(payload.getDeptPosition()), 100));
        params.put("mobilePhone", requireMaxLength("핸드폰", requireMobilePhone(payload.getMobilePhone()), 50));
        params.put("email", normalizeEmail("이메일", payload.getEmail()));
        params.put("phone1", requireMaxLength("전화번호1", normalizeText(payload.getPhone1()), 50));
        params.put("phone2", requireMaxLength("전화번호2", normalizeText(payload.getPhone2()), 50));
        params.put("fax", requireMaxLength("팩스번호", normalizeText(payload.getFax()), 50));
        params.put("remark", requireMaxLength("비고", normalizeText(payload.getRemark()), 500));
        params.put("cardImage", normalizeCardImage(payload.getCardImage()));
        params.put("sortSeq", payload.getSortSeq() == null ? 0 : payload.getSortSeq());
        params.put("createdBy", currentUserId);
        params.put("updatedBy", currentUserId);
        return params;
    }

    private void requireCustomerFound(Long tenantId, Long customerId) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("customerId", customerId);
        if (customerInfoDAO.selectCustomerById(params) == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "거래처를 찾을 수 없습니다.");
        }
    }

    private CustomerContactVO findByIdOrThrow(Long tenantId, Long customerId, Long contactId) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("customerId", customerId);
        params.put("contactId", contactId);
        CustomerContactVO contact = customerContactDAO.selectContactById(params);
        if (contact == null) {
            throw contactNotFound();
        }
        return contact;
    }

    private void validatePayload(CustomerContactSaveRequestVO payload) {
        if (payload == null) {
            throw new IllegalArgumentException("저장 요청이 비어 있습니다.");
        }
    }

    private void validateTenantId(Long tenantId) {
        if (tenantId == null) {
            throw new IllegalArgumentException("테넌트 정보가 없습니다.");
        }
    }

    private static Long requireId(Long id, String label) {
        if (id == null || id <= 0) {
            throw new IllegalArgumentException("올바른 " + label + " ID가 필요합니다.");
        }
        return id;
    }

    private String requireContactName(String value) {
        if (!StringUtils.hasText(value)) {
            throw new IllegalArgumentException("거래처담당자명은 필수입니다.");
        }
        return value.trim();
    }

    private String requireGender(String value) {
        if (!StringUtils.hasText(value)) {
            throw new IllegalArgumentException("성별은 M 또는 F여야 합니다.");
        }
        String normalized = value.trim().toUpperCase(Locale.ROOT);
        if (!"M".equals(normalized) && !"F".equals(normalized)) {
            throw new IllegalArgumentException("성별은 M 또는 F여야 합니다.");
        }
        return normalized;
    }

    private String requireMobilePhone(String value) {
        if (!StringUtils.hasText(value)) {
            throw new IllegalArgumentException("핸드폰은 필수입니다.");
        }
        return value.trim();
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

    private String normalizeText(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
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

    /**
     * F1Grid 이미지 컬럼과 동일한 data URL 문자열을 그대로 저장한다. 압축·인코딩·파일형식 판별은 클라이언트에서
     * 끝낸 뒤 넘어오므로, 여기서는 빈 값 정리와 방어적인 용량·형식 점검만 한다.
     */
    private String normalizeCardImage(String value) {
        String cardImage = normalizeText(value);
        if (cardImage == null) {
            return null;
        }
        if (!cardImage.startsWith(CARD_IMAGE_PREFIX)) {
            throw new IllegalArgumentException("명함사진 형식이 올바르지 않습니다.");
        }
        if (cardImage.length() > MAX_CARD_IMAGE_LENGTH) {
            throw new IllegalArgumentException("명함사진 용량이 너무 큽니다.");
        }
        return cardImage;
    }

    private ResponseStatusException contactNotFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "거래처담당자를 찾을 수 없습니다.");
    }
}
