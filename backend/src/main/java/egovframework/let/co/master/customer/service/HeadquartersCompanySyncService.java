package egovframework.let.co.master.customer.service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import egovframework.let.co.master.classification.domain.model.ClassificationVO;
import egovframework.let.co.master.classification.domain.repository.ClassificationDAO;
import egovframework.let.co.master.company.domain.model.CompanyInfoVO;
import egovframework.let.co.master.company.domain.repository.CompanyInfoDAO;
import egovframework.let.co.master.customer.domain.model.CustomerInfoVO;
import egovframework.let.co.master.customer.domain.repository.CustomerInfoDAO;

/** 분류1이 본사(HQ)인 거래처와 회사정보(tb_tenant)를 한 트랜잭션에서 서로 맞춘다. 트리거는 쓰지 않는다. */
@Component
public class HeadquartersCompanySyncService {

    public static final String HEADQUARTERS = "HQ";

    private final ClassificationDAO classificationDAO;
    private final CustomerInfoDAO customerInfoDAO;
    private final CompanyInfoDAO companyInfoDAO;

    public HeadquartersCompanySyncService(
            ClassificationDAO classificationDAO,
            CustomerInfoDAO customerInfoDAO,
            CompanyInfoDAO companyInfoDAO) {
        this.classificationDAO = classificationDAO;
        this.customerInfoDAO = customerInfoDAO;
        this.companyInfoDAO = companyInfoDAO;
    }

    /** 거래처·회사정보 저장의 첫 단계에서 호출한다. 본사 분류 행을 잠가 두 경로의 잠금 순서를 같게 한다. 본사 분류가 없으면 null. */
    public Long lockHeadquartersClassification(Long tenantId) throws Exception {
        ClassificationVO row = classificationDAO.selectPartnerBySystemCodeForUpdate(tenantId, HEADQUARTERS);
        return row == null ? null : row.getId();
    }

    /** 회사정보 조회 화면의 연동 안내용. 본사 거래처가 없으면 null. */
    public String findHeadquartersCustomerName(Long tenantId) throws Exception {
        return customerInfoDAO.selectHeadquartersCustomerName(tenantId);
    }

    /** 변경 이력 기록용: 본사 거래처의 현재 값. 본사 분류가 없거나 본사 거래처가 없으면 null(둘 이상이어도 첫 건). */
    public CustomerInfoVO findHeadquartersCustomer(Long tenantId, Long headquartersClassificationId) throws Exception {
        if (headquartersClassificationId == null) {
            return null;
        }
        List<Long> ids = findHeadquartersCustomerIds(tenantId, headquartersClassificationId, null);
        if (ids.isEmpty()) {
            return null;
        }
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("customerId", ids.get(0));
        return customerInfoDAO.selectCustomerById(params);
    }

    /** 변경 이력의 변경자는 로그인 코드다(이력관리 화면이 로그인 코드로 이름을 찾는다). 찾지 못하면 사용자 ID를 그대로 쓴다. */
    public String historyUser(Long tenantId, Long userId) {
        if (userId == null) {
            return null;
        }
        try {
            Map<String, Object> params = new HashMap<>();
            params.put("tenantId", tenantId);
            params.put("userId", userId);
            String loginCode = customerInfoDAO.selectLoginCodeByUserId(params);
            return StringUtils.hasText(loginCode) ? loginCode : String.valueOf(userId);
        } catch (Exception ex) {
            return String.valueOf(userId);
        }
    }

    public void requireNoOtherHeadquarters(Long tenantId, Long headquartersClassificationId, Long excludeCustomerId)
            throws Exception {
        if (!findHeadquartersCustomerIds(tenantId, headquartersClassificationId, excludeCustomerId).isEmpty()) {
            throw new IllegalArgumentException(
                    "이미 본사로 지정된 거래처가 있습니다. 기존 본사 거래처의 분류를 먼저 변경해 주세요.");
        }
    }

    /** 거래처가 처음 본사가 될 때: 거래처 값이 있으면 회사정보를 덮어쓰고, 비어 있으면 회사정보 값으로 채운다. */
    public void linkFirstTime(Long tenantId, Long actorId, CustomerInfoVO customer) throws Exception {
        CompanyInfoVO company = companyInfoDAO.selectCompanyInfo(tenantId);
        if (company == null) {
            throw new IllegalArgumentException("회사정보를 찾을 수 없어 본사로 지정할 수 없습니다.");
        }
        Shared merged = new Shared();
        merged.name = pick(customer.getCustomerName(), company.getCompanyName());
        merged.businessNo = pick(customer.getBusinessNo(), company.getBusinessNo());
        merged.president = pick(customer.getPresidentName(), company.getPresidentName());
        merged.status = pick(customer.getBusinessStatus1(), company.getBusinessCategory());
        merged.item = pick(customer.getBusinessItem1(), company.getBusinessType());
        merged.postCode = pick(customer.getPostCode(), company.getPostCode());
        merged.address = pick(customer.getAddress(), company.getAddress());
        merged.telephone = pick(customer.getTelephoneNo(), company.getTelephoneNo());
        merged.facsimile = pick(customer.getFacsimileNo(), company.getFacsimileNo());
        merged.validateLengths();
        writeCustomer(tenantId, actorId, customer.getCustomerId(), merged);
        writeCompany(tenantId, merged);
    }

    /** 이미 본사인 거래처를 저장한 뒤: 연동 항목을 회사정보에 반영한다. */
    public void pushToCompany(Long tenantId, CustomerInfoVO customer) throws Exception {
        Shared values = new Shared();
        values.name = trim(customer.getCustomerName());
        values.businessNo = trim(customer.getBusinessNo());
        values.president = trim(customer.getPresidentName());
        values.status = trim(customer.getBusinessStatus1());
        values.item = trim(customer.getBusinessItem1());
        values.postCode = trim(customer.getPostCode());
        values.address = trim(customer.getAddress());
        values.telephone = trim(customer.getTelephoneNo());
        values.facsimile = trim(customer.getFacsimileNo());
        values.validateLengths();
        writeCompany(tenantId, values);
    }

    /** 회사정보 저장 직전: 본사 거래처가 있으면 회사정보 입력값을 거래처에 반영한다(거래처 규칙 위반이면 저장을 막는다). */
    public void pullFromCompany(Long tenantId, Long actorId, Long headquartersClassificationId, CompanyInfoVO company)
            throws Exception {
        if (headquartersClassificationId == null) {
            return;
        }
        List<Long> ids = findHeadquartersCustomerIds(tenantId, headquartersClassificationId, null);
        if (ids.isEmpty()) {
            return;
        }
        if (ids.size() > 1) {
            throw new IllegalArgumentException("본사 거래처가 둘 이상입니다. 거래처 관리에서 본사 지정을 정리해 주세요.");
        }
        Long customerId = ids.get(0);
        Shared values = new Shared();
        values.name = trim(company.getCompanyName());
        values.businessNo = trim(company.getBusinessNo());
        values.president = trim(company.getPresidentName());
        values.status = trim(company.getBusinessCategory());
        values.item = trim(company.getBusinessType());
        values.postCode = trim(company.getPostCode());
        values.address = trim(company.getAddress());
        values.telephone = trim(company.getTelephoneNo());
        values.facsimile = trim(company.getFacsimileNo());
        try {
            values.validateLengths();
            requireNameAvailable(tenantId, customerId, values.name);
            requireBusinessNoAvailable(tenantId, customerId, values.businessNo);
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("본사 거래처에 반영할 수 없습니다: " + ex.getMessage(), ex);
        }
        writeCustomer(tenantId, actorId, customerId, values);
    }

    private List<Long> findHeadquartersCustomerIds(Long tenantId, Long classificationId, Long excludeCustomerId)
            throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("businessKind1", classificationId);
        params.put("excludeCustomerId", excludeCustomerId);
        return customerInfoDAO.selectCustomerIdsByKind1(params);
    }

    private void requireNameAvailable(Long tenantId, Long customerId, String name) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("customerName", name);
        params.put("excludeCustomerId", customerId);
        if (customerInfoDAO.selectCustomerIdByName(params) != null) {
            throw new IllegalArgumentException("이미 사용 중인 거래처명입니다.");
        }
    }

    private void requireBusinessNoAvailable(Long tenantId, Long customerId, String businessNo) throws Exception {
        String digits = businessNo == null ? "" : businessNo.replaceAll("[^0-9]", "");
        if (digits.isEmpty()) {
            return;
        }
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("businessNo", digits);
        params.put("excludeCustomerId", customerId);
        if (customerInfoDAO.selectCustomerIdByBusinessNo(params) != null) {
            throw new IllegalArgumentException("이미 사용 중인 사업자번호입니다.");
        }
    }

    private void writeCustomer(Long tenantId, Long actorId, Long customerId, Shared values) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("customerId", customerId);
        params.put("customerName", values.name);
        params.put("businessNo", blankToNull(values.businessNo));
        params.put("presidentName", blankToNull(values.president));
        params.put("businessStatus1", blankToNull(values.status));
        params.put("businessItem1", blankToNull(values.item));
        params.put("postCode", blankToNull(values.postCode));
        params.put("address", blankToNull(values.address));
        params.put("telephoneNo", blankToNull(values.telephone));
        params.put("facsimileNo", blankToNull(values.facsimile));
        params.put("updatedBy", actorId);
        if (customerInfoDAO.updateHeadquartersFields(params) == 0) {
            throw new IllegalArgumentException("본사 거래처를 찾을 수 없습니다.");
        }
    }

    private void writeCompany(Long tenantId, Shared values) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("companyName", values.name);
        params.put("businessNo", values.businessNo);
        params.put("businessType", values.item);
        params.put("businessCategory", values.status);
        params.put("presidentName", values.president);
        params.put("postCode", values.postCode);
        params.put("address", values.address);
        params.put("telephoneNo", values.telephone);
        params.put("facsimileNo", values.facsimile);
        if (companyInfoDAO.updateCompanyInfo(params) == 0) {
            throw new IllegalArgumentException("회사정보를 찾을 수 없습니다.");
        }
    }

    private static String pick(String customerValue, String companyValue) {
        return StringUtils.hasText(customerValue) ? customerValue.trim() : trim(companyValue);
    }

    private static String trim(String value) {
        return value == null ? "" : value.trim();
    }

    private static String blankToNull(String value) {
        return StringUtils.hasText(value) ? value : null;
    }

    /** 연동 항목 값. 길이 제한은 거래처·회사정보 중 더 짧은 쪽을 따른다. */
    private static final class Shared {
        String name = "";
        String businessNo = "";
        String president = "";
        String status = "";
        String item = "";
        String postCode = "";
        String address = "";
        String telephone = "";
        String facsimile = "";

        void validateLengths() {
            if (!StringUtils.hasText(name)) {
                throw new IllegalArgumentException("본사 거래처명(회사명)은 필수입니다.");
            }
            limit("회사명", name, 200);
            limit("사업자번호", businessNo, 12);
            limit("대표자명", president, 100);
            limit("업태", status, 100);
            limit("종목(업종)", item, 100);
            limit("우편번호", postCode, 7);
            limit("주소", address, 200);
            limit("전화번호", telephone, 50);
            limit("팩스번호", facsimile, 50);
        }

        private static void limit(String label, String value, int max) {
            if (value.codePointCount(0, value.length()) > max) {
                throw new IllegalArgumentException(
                        "본사 거래처 연동 중에는 " + label + "을(를) " + max + "자 이하로 입력해야 합니다.");
            }
        }
    }
}
