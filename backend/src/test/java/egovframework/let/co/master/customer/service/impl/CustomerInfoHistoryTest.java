package egovframework.let.co.master.customer.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.lang.reflect.Field;
import java.util.Collections;

import org.egovframe.rte.fdl.idgnr.EgovIdGnrService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.co.master.classification.domain.model.ClassificationKind;
import egovframework.let.co.master.classification.domain.model.ClassificationVO;
import egovframework.let.co.master.classification.domain.repository.ClassificationDAO;
import egovframework.let.co.master.classification.service.ClassificationSelectionValidator;
import egovframework.let.co.master.company.domain.model.CompanyInfoVO;
import egovframework.let.co.master.company.domain.repository.CompanyInfoDAO;
import egovframework.let.co.master.company.service.impl.CompanyInfoServiceImpl;
import egovframework.let.co.master.customer.domain.model.CustomerInfoSaveRequestVO;
import egovframework.let.co.master.customer.domain.model.CustomerInfoVO;
import egovframework.let.co.master.customer.domain.repository.CustomerInfoDAO;
import egovframework.let.co.master.customer.service.HeadquartersCompanySyncService;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.HistoryIgnore;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

/** 거래처 등록·수정과 회사정보 저장으로 인한 본사 거래처 갱신이 변경 이력을 올바른 인자로 한 번만 기록하는지 확인한다. */
class CustomerInfoHistoryTest {

    private static final Long TENANT = 9L;
    private static final Long ACTOR = 101L;
    private static final Long HQ_CLASS = 5L;

    private final CustomerInfoDAO dao = mock(CustomerInfoDAO.class);
    private final EgovIdGnrService generator = mock(EgovIdGnrService.class);
    private final ClassificationDAO classificationDao = mock(ClassificationDAO.class);
    private final CompanyInfoDAO companyDao = mock(CompanyInfoDAO.class);
    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private HeadquartersCompanySyncService headquarters;
    private CustomerInfoServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        headquarters = new HeadquartersCompanySyncService(classificationDao, dao, companyDao);
        service = new CustomerInfoServiceImpl(dao, generator, new ClassificationSelectionValidator(classificationDao),
                headquarters, history);
        when(generator.getNextStringId()).thenReturn("000031");
        when(dao.selectCustomerIdByCode(anyMap())).thenReturn(null);
        when(dao.selectCustomerIdByName(anyMap())).thenReturn(null);
        when(dao.selectCustomerIdByBusinessNo(anyMap())).thenReturn(null);
        when(dao.selectLoginCodeByUserId(anyMap())).thenReturn("admin");
    }

    private static CustomerInfoVO customer(Long id, String code, String name) {
        CustomerInfoVO vo = new CustomerInfoVO();
        vo.setCustomerId(id);
        vo.setCustomerCode(code);
        vo.setCustomerName(name);
        return vo;
    }

    private static CustomerInfoSaveRequestVO payload(String name) {
        CustomerInfoSaveRequestVO vo = new CustomerInfoSaveRequestVO();
        vo.setCustomerName(name);
        vo.setUseAt("Y");
        return vo;
    }

    @Test
    void createRecordsTheSavedCustomerWithTheLoginCodeOfTheActor() throws Exception {
        CustomerInfoVO saved = customer(31L, "000031", "Acme");
        when(dao.insertCustomer(anyMap())).thenReturn(31L);
        when(dao.selectCustomerById(anyMap())).thenReturn(saved);

        service.createCustomer(TENANT, ACTOR, payload("Acme"));

        verify(history).recordCreate(ChangeDoc.CUSTOMER, TENANT, "admin", 31L, "000031", saved);
        verify(history, never()).recordUpdate(any(), anyLong(), anyString(), anyLong(), anyString(), any(), any());
    }

    @Test
    void updateRecordsBeforeAndAfter() throws Exception {
        CustomerInfoVO before = customer(12L, "000012", "Old");
        CustomerInfoVO after = customer(12L, "000012", "New");
        when(dao.selectCustomerById(anyMap())).thenReturn(before, after);
        when(dao.updateCustomer(anyMap())).thenReturn(1);

        service.updateCustomer(TENANT, ACTOR, 12L, payload("New"));

        verify(history).recordUpdate(ChangeDoc.CUSTOMER, TENANT, "admin", 12L, "000012", before, after);
        verify(history, never()).recordCreate(any(), anyLong(), anyString(), anyLong(), anyString(), any());
    }

    @Test
    void usesTheUserIdWhenTheLoginCodeCannotBeFoundOrLookupFails() throws Exception {
        CustomerInfoVO saved = customer(31L, "000031", "Acme");
        when(dao.insertCustomer(anyMap())).thenReturn(31L);
        when(dao.selectCustomerById(anyMap())).thenReturn(saved);

        when(dao.selectLoginCodeByUserId(anyMap())).thenReturn(null);
        service.createCustomer(TENANT, ACTOR, payload("Acme"));
        verify(history).recordCreate(ChangeDoc.CUSTOMER, TENANT, "101", 31L, "000031", saved);

        org.mockito.Mockito.clearInvocations(history);
        when(dao.selectLoginCodeByUserId(anyMap())).thenThrow(new IllegalStateException("db"));
        service.createCustomer(TENANT, ACTOR, payload("Acme"));
        verify(history).recordCreate(ChangeDoc.CUSTOMER, TENANT, "101", 31L, "000031", saved);
    }

    @Test
    void doesNotRecordWhenTheSaveFails() throws Exception {
        when(dao.selectCustomerIdByName(anyMap())).thenReturn(77L);

        assertThatThrownBy(() -> service.createCustomer(TENANT, ACTOR, payload("Acme")))
                .isInstanceOf(IllegalArgumentException.class);

        CustomerInfoVO existing = customer(12L, "000012", "Old");
        when(dao.selectCustomerIdByName(anyMap())).thenReturn(null);
        when(dao.selectCustomerById(anyMap())).thenReturn(existing);
        when(dao.updateCustomer(anyMap())).thenReturn(0);
        assertThatThrownBy(() -> service.updateCustomer(TENANT, ACTOR, 12L, payload("Old")))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatus()).isEqualTo(HttpStatus.NOT_FOUND);

        verifyNoInteractions(history);
    }

    @Test
    void headquartersCustomerIsRecordedWithTheValueAfterLinkingThenFinalReread() throws Exception {
        ClassificationVO hq = new ClassificationVO();
        hq.setId(HQ_CLASS);
        when(classificationDao.selectPartnerBySystemCodeForUpdate(TENANT, "HQ")).thenReturn(hq);
        ClassificationVO root = new ClassificationVO();
        root.setId(HQ_CLASS);
        root.setLevel(1);
        root.setUseAt("Y");
        when(classificationDao.selectById(ClassificationKind.PARTNER, TENANT, HQ_CLASS)).thenReturn(root);
        when(dao.selectCustomerIdsByKind1(anyMap())).thenReturn(Collections.emptyList());
        when(dao.insertCustomer(anyMap())).thenReturn(31L);
        when(companyDao.selectCompanyInfo(TENANT)).thenReturn(new CompanyInfoVO());
        when(companyDao.updateCompanyInfo(anyMap())).thenReturn(1);
        when(dao.updateHeadquartersFields(anyMap())).thenReturn(1);
        CustomerInfoVO first = customer(31L, "000031", "HQ");
        CustomerInfoVO relinked = customer(31L, "000031", "HQ(회사정보 반영)");
        when(dao.selectCustomerById(anyMap())).thenReturn(first, relinked);
        CustomerInfoSaveRequestVO request = payload("HQ");
        request.setBusinessKind1(HQ_CLASS);

        service.createCustomer(TENANT, ACTOR, request);

        verify(history).recordCreate(ChangeDoc.CUSTOMER, TENANT, "admin", 31L, "000031", relinked);
    }

    @Test
    void companySaveRecordsTheHeadquartersCustomerOnce() throws Exception {
        CompanyInfoServiceImpl company = new CompanyInfoServiceImpl(companyDao, headquarters, history);
        ClassificationVO hq = new ClassificationVO();
        hq.setId(HQ_CLASS);
        when(classificationDao.selectPartnerBySystemCodeForUpdate(TENANT, "HQ")).thenReturn(hq);
        when(dao.selectCustomerIdsByKind1(anyMap())).thenReturn(Collections.singletonList(3L));
        when(dao.updateHeadquartersFields(anyMap())).thenReturn(1);
        when(companyDao.updateCompanyInfo(anyMap())).thenReturn(1);
        when(companyDao.selectCompanyInfo(TENANT)).thenReturn(new CompanyInfoVO());
        CustomerInfoVO before = customer(3L, "000003", "Old HQ");
        CustomerInfoVO after = customer(3L, "000003", "New HQ");
        when(dao.selectCustomerById(anyMap())).thenReturn(before, after);
        CompanyInfoVO request = new CompanyInfoVO();
        request.setCompanyName("New HQ");

        company.updateCompanyInfo(TENANT, ACTOR, request);

        verify(history).recordUpdate(ChangeDoc.CUSTOMER, TENANT, "admin", 3L, "000003", before, after);
        verify(history, never()).recordCreate(any(), anyLong(), anyString(), anyLong(), anyString(), any());
    }

    @Test
    void companySaveDoesNotRecordWhenThereIsNoHeadquartersCustomer() throws Exception {
        CompanyInfoServiceImpl company = new CompanyInfoServiceImpl(companyDao, headquarters, history);
        ClassificationVO hq = new ClassificationVO();
        hq.setId(HQ_CLASS);
        when(classificationDao.selectPartnerBySystemCodeForUpdate(TENANT, "HQ")).thenReturn(hq);
        when(dao.selectCustomerIdsByKind1(anyMap())).thenReturn(Collections.emptyList());
        when(companyDao.updateCompanyInfo(anyMap())).thenReturn(1);
        when(companyDao.selectCompanyInfo(TENANT)).thenReturn(new CompanyInfoVO());
        CompanyInfoVO request = new CompanyInfoVO();
        request.setCompanyName("New HQ");

        company.updateCompanyInfo(TENANT, ACTOR, request);

        verifyNoInteractions(history);
    }

    @Test
    void companySaveDoesNotRecordWhenTheCompanyUpdateFails() throws Exception {
        CompanyInfoServiceImpl company = new CompanyInfoServiceImpl(companyDao, headquarters, history);
        ClassificationVO hq = new ClassificationVO();
        hq.setId(HQ_CLASS);
        when(classificationDao.selectPartnerBySystemCodeForUpdate(TENANT, "HQ")).thenReturn(hq);
        when(dao.selectCustomerIdsByKind1(anyMap())).thenReturn(Collections.singletonList(3L));
        when(dao.updateHeadquartersFields(anyMap())).thenReturn(1);
        when(dao.selectCustomerById(anyMap())).thenReturn(customer(3L, "000003", "Old HQ"));
        when(companyDao.updateCompanyInfo(anyMap())).thenReturn(0);
        CompanyInfoVO request = new CompanyInfoVO();
        request.setCompanyName("New HQ");

        assertThatThrownBy(() -> company.updateCompanyInfo(TENANT, ACTOR, request))
                .isInstanceOf(ResponseStatusException.class);

        verifyNoInteractions(history);
    }

    @Test
    void derivedDisplayFieldIsExcludedFromTheSnapshot() throws Exception {
        Field systemCode = CustomerInfoVO.class.getDeclaredField("businessKind1SystemCode");
        assertThat(systemCode.isAnnotationPresent(HistoryIgnore.class)).isTrue();
        Field kindName = CustomerInfoVO.class.getDeclaredField("businessKind1Name");
        assertThat(kindName.isAnnotationPresent(HistoryIgnore.class)).isFalse();
    }

    @Test
    void anUpdateThatDoesNotChangeTheCustomerStillPassesBeforeAndAfterToTheSharedService() throws Exception {
        CustomerInfoVO same = customer(12L, "000012", "Same");
        when(dao.selectCustomerById(anyMap())).thenReturn(same);
        when(dao.updateCustomer(anyMap())).thenReturn(1);

        service.updateCustomer(TENANT, ACTOR, 12L, payload("Same"));

        verify(history).recordUpdate(eq(ChangeDoc.CUSTOMER), eq(TENANT), eq("admin"), eq(12L), eq("000012"), eq(same), eq(same));
    }
}
