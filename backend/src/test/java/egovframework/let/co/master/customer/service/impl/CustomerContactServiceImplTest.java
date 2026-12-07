package egovframework.let.co.master.customer.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Collections;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.co.master.customer.domain.model.CustomerContactSaveRequestVO;
import egovframework.let.co.master.customer.domain.model.CustomerContactVO;
import egovframework.let.co.master.customer.domain.model.CustomerInfoVO;
import egovframework.let.co.master.customer.domain.repository.CustomerContactDAO;
import egovframework.let.co.master.customer.domain.repository.CustomerInfoDAO;

class CustomerContactServiceImplTest {

    private final CustomerContactDAO contactDao = mock(CustomerContactDAO.class);
    private final CustomerInfoDAO customerInfoDAO = mock(CustomerInfoDAO.class);
    private CustomerContactServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        service = new CustomerContactServiceImpl(contactDao, customerInfoDAO);
        CustomerInfoVO existingCustomer = new CustomerInfoVO();
        existingCustomer.setCustomerId(5L);
        when(customerInfoDAO.selectCustomerById(anyMap())).thenReturn(existingCustomer);
    }

    private CustomerContactSaveRequestVO payload(String name, String gender, String mobile) {
        CustomerContactSaveRequestVO payload = new CustomerContactSaveRequestVO();
        payload.setContactName(name);
        payload.setGender(gender);
        payload.setMobilePhone(mobile);
        return payload;
    }

    @Test
    void listContactsChecksCustomerExistsAndScopesByTenantAndCustomer() throws Exception {
        when(contactDao.selectContactList(anyMap())).thenReturn(Collections.emptyList());

        service.listContacts(9L, 5L);

        ArgumentCaptor<Map<String, Object>> captured = ArgumentCaptor.forClass(Map.class);
        verify(contactDao).selectContactList(captured.capture());
        assertThat(captured.getValue()).containsEntry("tenantId", 9L).containsEntry("customerId", 5L);
    }

    @Test
    void listContactsThrowsNotFoundWhenCustomerMissing() throws Exception {
        when(customerInfoDAO.selectCustomerById(anyMap())).thenReturn(null);

        assertThatThrownBy(() -> service.listContacts(9L, 5L))
                .isInstanceOf(ResponseStatusException.class)
                .hasFieldOrPropertyWithValue("status", HttpStatus.NOT_FOUND);
        verify(contactDao, never()).selectContactList(anyMap());
    }

    @Test
    void createContactRejectsBlankContactName() throws Exception {
        assertThatThrownBy(() -> service.createContact(9L, 101L, 5L, payload("  ", "M", "010-1111-2222")))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("거래처담당자명");
        verify(contactDao, never()).insertContact(anyMap());
    }

    @Test
    void createContactRejectsMissingGender() throws Exception {
        assertThatThrownBy(() -> service.createContact(9L, 101L, 5L, payload("Kim", null, "010-1111-2222")))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("성별");
        verify(contactDao, never()).insertContact(anyMap());
    }

    @Test
    void createContactRejectsInvalidGenderValue() throws Exception {
        assertThatThrownBy(() -> service.createContact(9L, 101L, 5L, payload("Kim", "X", "010-1111-2222")))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("성별");
        verify(contactDao, never()).insertContact(anyMap());
    }

    @Test
    void createContactRejectsBlankMobilePhone() throws Exception {
        assertThatThrownBy(() -> service.createContact(9L, 101L, 5L, payload("Kim", "M", " ")))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("핸드폰");
        verify(contactDao, never()).insertContact(anyMap());
    }

    @Test
    void createContactRejectsInvalidEmailFormat() throws Exception {
        CustomerContactSaveRequestVO request = payload("Kim", "M", "010-1111-2222");
        request.setEmail("not-an-email");
        assertThatThrownBy(() -> service.createContact(9L, 101L, 5L, request))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("이메일");
        verify(contactDao, never()).insertContact(anyMap());
    }

    @Test
    void createContactRejectsOverLengthFields() throws Exception {
        CustomerContactSaveRequestVO longName = payload("Kim", "M", "010-1111-2222");
        StringBuilder name = new StringBuilder();
        for (int i = 0; i < 101; i++) name.append('a');
        longName.setContactName(name.toString());
        assertThatThrownBy(() -> service.createContact(9L, 101L, 5L, longName))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("거래처담당자명");

        CustomerContactSaveRequestVO longRemark = payload("Kim", "M", "010-1111-2222");
        StringBuilder remark = new StringBuilder();
        for (int i = 0; i < 501; i++) remark.append('a');
        longRemark.setRemark(remark.toString());
        assertThatThrownBy(() -> service.createContact(9L, 101L, 5L, longRemark))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("비고");
        verify(contactDao, never()).insertContact(anyMap());
    }

    @Test
    void createContactDefaultsUseAtToYWhenBlankAndStampsCustomerIdAndAudit() throws Exception {
        when(contactDao.insertContact(anyMap())).thenReturn(31L);
        CustomerContactVO saved = new CustomerContactVO();
        saved.setContactId(31L);
        when(contactDao.selectContactById(anyMap())).thenReturn(saved);

        CustomerContactVO result = service.createContact(9L, 101L, 5L, payload("Kim", "m", "010-1111-2222"));

        assertThat(result).isSameAs(saved);
        ArgumentCaptor<Map<String, Object>> captured = ArgumentCaptor.forClass(Map.class);
        verify(contactDao).insertContact(captured.capture());
        assertThat(captured.getValue()).containsEntry("tenantId", 9L)
                .containsEntry("customerId", 5L)
                .containsEntry("useAt", "Y")
                .containsEntry("contactName", "Kim")
                .containsEntry("gender", "M")
                .containsEntry("mobilePhone", "010-1111-2222")
                .containsEntry("createdBy", 101L)
                .containsEntry("updatedBy", 101L);
    }

    @Test
    void updateContactRequiresUseAtExplicitly() throws Exception {
        assertThatThrownBy(() -> service.updateContact(9L, 101L, 5L, 31L, payload("Kim", "M", "010-1111-2222")))
                .isInstanceOf(IllegalArgumentException.class);
        verify(contactDao, never()).updateContact(anyMap());
    }

    @Test
    void updateContactBuildsUpdateParamsScopedByContactCustomerTenant() throws Exception {
        when(contactDao.updateContact(anyMap())).thenReturn(1);
        CustomerContactVO saved = new CustomerContactVO();
        saved.setContactId(31L);
        when(contactDao.selectContactById(anyMap())).thenReturn(saved);
        CustomerContactSaveRequestVO request = payload("Kim", "M", "010-1111-2222");
        request.setUseAt("N");

        CustomerContactVO result = service.updateContact(9L, 101L, 5L, 31L, request);

        assertThat(result).isSameAs(saved);
        ArgumentCaptor<Map<String, Object>> captured = ArgumentCaptor.forClass(Map.class);
        verify(contactDao).updateContact(captured.capture());
        assertThat(captured.getValue()).containsEntry("tenantId", 9L)
                .containsEntry("customerId", 5L)
                .containsEntry("contactId", 31L)
                .containsEntry("useAt", "N")
                .containsEntry("updatedBy", 101L);
    }

    @Test
    void updateContactThrowsNotFoundWhenZeroRowsUpdated() throws Exception {
        when(contactDao.updateContact(anyMap())).thenReturn(0);
        CustomerContactSaveRequestVO request = payload("Kim", "M", "010-1111-2222");
        request.setUseAt("Y");

        assertThatThrownBy(() -> service.updateContact(9L, 101L, 5L, 31L, request))
                .isInstanceOf(ResponseStatusException.class)
                .hasFieldOrPropertyWithValue("status", HttpStatus.NOT_FOUND);
    }

    @Test
    void deleteContactCallsDaoDeleteScopedByIds() throws Exception {
        when(contactDao.deleteContact(anyMap())).thenReturn(1);

        service.deleteContact(9L, 5L, 31L);

        ArgumentCaptor<Map<String, Object>> captured = ArgumentCaptor.forClass(Map.class);
        verify(contactDao).deleteContact(captured.capture());
        assertThat(captured.getValue()).containsEntry("tenantId", 9L)
                .containsEntry("customerId", 5L)
                .containsEntry("contactId", 31L);
    }

    @Test
    void deleteContactThrowsNotFoundWhenZeroRowsDeleted() throws Exception {
        when(contactDao.deleteContact(anyMap())).thenReturn(0);

        assertThatThrownBy(() -> service.deleteContact(9L, 5L, 31L))
                .isInstanceOf(ResponseStatusException.class)
                .hasFieldOrPropertyWithValue("status", HttpStatus.NOT_FOUND);
    }

    @Test
    void createContactRoundTripsTrimmedCardImageDataUrlThroughInsertParams() throws Exception {
        when(contactDao.insertContact(anyMap())).thenReturn(31L);
        CustomerContactVO saved = new CustomerContactVO();
        saved.setContactId(31L);
        when(contactDao.selectContactById(anyMap())).thenReturn(saved);
        CustomerContactSaveRequestVO request = payload("Kim", "M", "010-1111-2222");
        request.setCardImage("  data:image/png;base64,iVBORw0KGgo=  ");

        service.createContact(9L, 101L, 5L, request);

        ArgumentCaptor<Map<String, Object>> captured = ArgumentCaptor.forClass(Map.class);
        verify(contactDao).insertContact(captured.capture());
        assertThat(captured.getValue()).containsEntry("cardImage", "data:image/png;base64,iVBORw0KGgo=");
    }

    @Test
    void updateContactTreatsBlankCardImageAsNull() throws Exception {
        when(contactDao.updateContact(anyMap())).thenReturn(1);
        CustomerContactVO saved = new CustomerContactVO();
        saved.setContactId(31L);
        when(contactDao.selectContactById(anyMap())).thenReturn(saved);
        CustomerContactSaveRequestVO request = payload("Kim", "M", "010-1111-2222");
        request.setUseAt("Y");
        request.setCardImage("   ");

        service.updateContact(9L, 101L, 5L, 31L, request);

        ArgumentCaptor<Map<String, Object>> captured = ArgumentCaptor.forClass(Map.class);
        verify(contactDao).updateContact(captured.capture());
        assertThat(captured.getValue()).containsEntry("cardImage", null);
    }

    @Test
    void createContactRejectsCardImageThatIsNotADataUrl() throws Exception {
        CustomerContactSaveRequestVO request = payload("Kim", "M", "010-1111-2222");
        request.setCardImage("not-a-data-url");

        assertThatThrownBy(() -> service.createContact(9L, 101L, 5L, request))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("명함사진");
        verify(contactDao, never()).insertContact(anyMap());
    }

    @Test
    void createContactRejectsOversizedCardImage() throws Exception {
        StringBuilder huge = new StringBuilder("data:image/png;base64,");
        for (int i = 0; i < 5 * 1024 * 1024 + 1; i++) {
            huge.append('A');
        }
        CustomerContactSaveRequestVO request = payload("Kim", "M", "010-1111-2222");
        request.setCardImage(huge.toString());

        assertThatThrownBy(() -> service.createContact(9L, 101L, 5L, request))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("명함사진 용량이 너무 큽니다.");
        verify(contactDao, never()).insertContact(anyMap());
    }
}
