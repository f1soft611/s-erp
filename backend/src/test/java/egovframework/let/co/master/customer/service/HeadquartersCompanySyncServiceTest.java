package egovframework.let.co.master.customer.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Arrays;
import java.util.Collections;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import egovframework.let.co.master.classification.domain.model.ClassificationVO;
import egovframework.let.co.master.classification.domain.repository.ClassificationDAO;
import egovframework.let.co.master.company.domain.model.CompanyInfoVO;
import egovframework.let.co.master.company.domain.repository.CompanyInfoDAO;
import egovframework.let.co.master.customer.domain.model.CustomerInfoVO;
import egovframework.let.co.master.customer.domain.repository.CustomerInfoDAO;

class HeadquartersCompanySyncServiceTest {
    private static final Long TENANT = 9L;
    private static final Long ACTOR = 101L;
    private static final Long HQ_CLASS = 5L;

    private ClassificationDAO classificationDAO;
    private CustomerInfoDAO customerInfoDAO;
    private CompanyInfoDAO companyInfoDAO;
    private HeadquartersCompanySyncService service;

    @BeforeEach
    void setUp() {
        classificationDAO = mock(ClassificationDAO.class);
        customerInfoDAO = mock(CustomerInfoDAO.class);
        companyInfoDAO = mock(CompanyInfoDAO.class);
        service = new HeadquartersCompanySyncService(classificationDAO, customerInfoDAO, companyInfoDAO);
    }

    @Test
    void locksTheHeadquartersClassificationAndReturnsItsId() throws Exception {
        ClassificationVO hq = new ClassificationVO();
        hq.setId(HQ_CLASS);
        when(classificationDAO.selectPartnerBySystemCodeForUpdate(TENANT, "HQ")).thenReturn(hq);
        assertThat(service.lockHeadquartersClassification(TENANT)).isEqualTo(HQ_CLASS);
        when(classificationDAO.selectPartnerBySystemCodeForUpdate(TENANT, "HQ")).thenReturn(null);
        assertThat(service.lockHeadquartersClassification(TENANT)).isNull();
    }

    @Test
    void rejectsASecondHeadquartersWithAGuidingMessage() throws Exception {
        when(customerInfoDAO.selectCustomerIdsByKind1(anyMap())).thenReturn(Collections.singletonList(3L));
        assertThatThrownBy(() -> service.requireNoOtherHeadquarters(TENANT, HQ_CLASS, 12L))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("기존 본사 거래처의 분류를 먼저 변경");
        ArgumentCaptor<Map<String, Object>> params = mapCaptor();
        verify(customerInfoDAO).selectCustomerIdsByKind1(params.capture());
        assertThat(params.getValue()).containsEntry("tenantId", TENANT).containsEntry("businessKind1", HQ_CLASS)
                .containsEntry("excludeCustomerId", 12L);
        when(customerInfoDAO.selectCustomerIdsByKind1(anyMap())).thenReturn(Collections.emptyList());
        service.requireNoOtherHeadquarters(TENANT, HQ_CLASS, 12L);
    }

    @Test
    void firstLinkKeepsCustomerValuesAndFillsBlanksFromCompanyInfo() throws Exception {
        CompanyInfoVO company = company("회사명", "123-45-67890", "홍길동", "서울", "02-1");
        when(companyInfoDAO.selectCompanyInfo(TENANT)).thenReturn(company);
        when(customerInfoDAO.updateHeadquartersFields(anyMap())).thenReturn(1);
        when(companyInfoDAO.updateCompanyInfo(anyMap())).thenReturn(1);
        CustomerInfoVO customer = new CustomerInfoVO();
        customer.setCustomerId(12L);
        customer.setCustomerName(" 본사 거래처 ");
        customer.setAddress("부산");

        service.linkFirstTime(TENANT, ACTOR, customer);

        ArgumentCaptor<Map<String, Object>> customerParams = mapCaptor();
        verify(customerInfoDAO).updateHeadquartersFields(customerParams.capture());
        assertThat(customerParams.getValue()).containsEntry("customerId", 12L)
                .containsEntry("updatedBy", ACTOR)
                .containsEntry("customerName", "본사 거래처")
                .containsEntry("address", "부산")
                .containsEntry("businessNo", "123-45-67890")
                .containsEntry("presidentName", "홍길동")
                .containsEntry("telephoneNo", "02-1")
                .containsEntry("businessStatus1", "전자")
                .containsEntry("businessItem1", "제조업");
        ArgumentCaptor<Map<String, Object>> companyParams = mapCaptor();
        verify(companyInfoDAO).updateCompanyInfo(companyParams.capture());
        assertThat(companyParams.getValue()).containsEntry("tenantId", TENANT)
                .containsEntry("companyName", "본사 거래처").containsEntry("address", "부산")
                .containsEntry("businessNo", "123-45-67890")
                .containsEntry("businessCategory", "전자").containsEntry("businessType", "제조업")
                .doesNotContainKey("stampImage");
    }

    @Test
    void firstLinkRejectsValuesTooLongForCompanyInfoBeforeWriting() throws Exception {
        when(companyInfoDAO.selectCompanyInfo(TENANT)).thenReturn(new CompanyInfoVO());
        CustomerInfoVO customer = new CustomerInfoVO();
        customer.setCustomerId(12L);
        customer.setCustomerName("본사");
        customer.setBusinessNo("1234567890123");

        assertThatThrownBy(() -> service.linkFirstTime(TENANT, ACTOR, customer))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("사업자번호");
        verify(customerInfoDAO, never()).updateHeadquartersFields(anyMap());
        verify(companyInfoDAO, never()).updateCompanyInfo(anyMap());
    }

    @Test
    void pushWritesOnlyTheLinkedFieldsToCompanyInfo() throws Exception {
        when(companyInfoDAO.updateCompanyInfo(anyMap())).thenReturn(1);
        CustomerInfoVO customer = new CustomerInfoVO();
        customer.setCustomerName("본사");
        customer.setFacsimileNo("02-2");

        service.pushToCompany(TENANT, customer);

        ArgumentCaptor<Map<String, Object>> params = mapCaptor();
        verify(companyInfoDAO).updateCompanyInfo(params.capture());
        assertThat(params.getValue()).containsEntry("companyName", "본사").containsEntry("facsimileNo", "02-2")
                .containsEntry("businessNo", "");
        verifyNoInteractions(customerInfoDAO);
    }

    @Test
    void pullDoesNothingWithoutAHeadquartersClassificationOrCustomer() throws Exception {
        service.pullFromCompany(TENANT, ACTOR, null, company("회사", "", "", "", ""));
        verifyNoInteractions(customerInfoDAO);
        when(customerInfoDAO.selectCustomerIdsByKind1(anyMap())).thenReturn(Collections.emptyList());
        service.pullFromCompany(TENANT, ACTOR, HQ_CLASS, company("회사", "", "", "", ""));
        verify(customerInfoDAO, never()).updateHeadquartersFields(anyMap());
    }

    @Test
    void pullCopiesCompanyInfoToTheHeadquartersCustomer() throws Exception {
        when(customerInfoDAO.selectCustomerIdsByKind1(anyMap())).thenReturn(Collections.singletonList(12L));
        when(customerInfoDAO.updateHeadquartersFields(anyMap())).thenReturn(1);
        when(customerInfoDAO.selectCustomerIdByName(anyMap())).thenReturn(null);
        when(customerInfoDAO.selectCustomerIdByBusinessNo(anyMap())).thenReturn(null);

        service.pullFromCompany(TENANT, ACTOR, HQ_CLASS, company(" 새 회사 ", "123-45-67890", "", "서울", ""));

        ArgumentCaptor<Map<String, Object>> params = mapCaptor();
        verify(customerInfoDAO).updateHeadquartersFields(params.capture());
        assertThat(params.getValue()).containsEntry("customerId", 12L).containsEntry("customerName", "새 회사")
                .containsEntry("businessNo", "123-45-67890").containsEntry("presidentName", null)
                .containsEntry("address", "서울").containsEntry("updatedBy", ACTOR);
    }

    @Test
    void pullRejectsCustomerRuleViolationsWithoutWriting() throws Exception {
        when(customerInfoDAO.selectCustomerIdsByKind1(anyMap())).thenReturn(Collections.singletonList(12L));
        when(customerInfoDAO.selectCustomerIdByName(anyMap())).thenReturn(30L);
        assertThatThrownBy(() -> service.pullFromCompany(TENANT, ACTOR, HQ_CLASS, company("중복", "", "", "", "")))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("본사 거래처에 반영할 수 없습니다")
                .hasMessageContaining("거래처명");

        when(customerInfoDAO.selectCustomerIdByName(anyMap())).thenReturn(null);
        when(customerInfoDAO.selectCustomerIdByBusinessNo(anyMap())).thenReturn(31L);
        assertThatThrownBy(() -> service.pullFromCompany(TENANT, ACTOR, HQ_CLASS,
                company("회사", "123-45-67890", "", "", "")))
                .hasMessageContaining("사업자번호");

        String tooLongAddress = new String(new char[201]).replace('\0', 'a');
        assertThatThrownBy(() -> service.pullFromCompany(TENANT, ACTOR, HQ_CLASS,
                company("회사", "", "", tooLongAddress, "")))
                .hasMessageContaining("주소");
        verify(customerInfoDAO, never()).updateHeadquartersFields(anyMap());
    }

    @Test
    void pullRejectsMoreThanOneHeadquartersCustomer() throws Exception {
        when(customerInfoDAO.selectCustomerIdsByKind1(anyMap())).thenReturn(Arrays.asList(1L, 2L));
        assertThatThrownBy(() -> service.pullFromCompany(TENANT, ACTOR, HQ_CLASS, company("회사", "", "", "", "")))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("둘 이상");
        verify(customerInfoDAO, never()).updateHeadquartersFields(anyMap());
    }

    private CompanyInfoVO company(String name, String businessNo, String president, String address, String tel) {
        CompanyInfoVO company = new CompanyInfoVO();
        company.setCompanyName(name);
        company.setBusinessNo(businessNo);
        company.setPresidentName(president);
        company.setAddress(address);
        company.setTelephoneNo(tel);
        company.setBusinessCategory("전자");
        company.setBusinessType("제조업");
        return company;
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    private ArgumentCaptor<Map<String, Object>> mapCaptor() {
        return ArgumentCaptor.forClass((Class) Map.class);
    }
}
