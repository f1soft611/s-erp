package egovframework.let.co.master.customer.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Collections;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import egovframework.let.co.master.customer.domain.model.CustomerContactBatchChangeSetVO;
import egovframework.let.co.master.customer.domain.model.CustomerContactBatchSaveRequestVO;
import egovframework.let.co.master.customer.domain.model.CustomerContactBatchSaveResultVO;
import egovframework.let.co.master.customer.domain.model.CustomerContactChangeVO;
import egovframework.let.co.master.customer.domain.model.CustomerContactVO;
import egovframework.let.co.master.customer.service.CustomerContactService;

@ExtendWith(MockitoExtension.class)
class CustomerContactBatchServiceImplTest {

    @Mock
    private CustomerContactService customerContactService;

    private CustomerContactBatchServiceImpl service;

    @BeforeEach
    void setUp() {
        service = new CustomerContactBatchServiceImpl(customerContactService);
    }

    @Test
    void saveBatchStampsPathCustomerIdOnInsertedUpdatedAndDeletedRows() throws Exception {
        CustomerContactVO created = new CustomerContactVO();
        created.setContactId(31L);
        CustomerContactVO updated = new CustomerContactVO();
        updated.setContactId(12L);
        when(customerContactService.createContact(eq(9L), eq(101L), eq(5L), any())).thenReturn(created);
        when(customerContactService.updateContact(eq(9L), eq(101L), eq(5L), eq(12L), any())).thenReturn(updated);

        CustomerContactBatchSaveResultVO result = service.saveBatch(9L, 101L, 5L, batch());

        assertThat(result.getContacts()).containsExactly(created, updated);
        assertThat(result.getRowIdMappings()).containsEntry("new-contact", 31L).containsEntry("12", 12L);
        verify(customerContactService).createContact(eq(9L), eq(101L), eq(5L), any());
        verify(customerContactService).updateContact(eq(9L), eq(101L), eq(5L), eq(12L), any());
        verify(customerContactService).deleteContact(9L, 5L, 7L);
    }

    @Test
    void saveBatchRejectsDuplicateRequestIdsBeforeWriting() {
        CustomerContactBatchSaveRequestVO request = batch();
        request.getContacts().getInsertedRows().get(0).setContactId("12");

        assertThatThrownBy(() -> service.saveBatch(9L, 101L, 5L, request)).hasMessageContaining("중복");
        verifyNoInteractions(customerContactService);
    }

    @Test
    void saveBatchRejectsMissingRequiredFieldsBeforeWritingAnyRows() throws Exception {
        CustomerContactBatchSaveRequestVO request = batch();
        request.getContacts().getInsertedRows().get(0).setContactName("");

        assertThatThrownBy(() -> service.saveBatch(9L, 101L, 5L, request))
                .isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(customerContactService);
    }

    @Test
    void saveBatchRejectsInvalidUpdateAndDeleteIds() throws Exception {
        CustomerContactBatchSaveRequestVO request = batch();
        request.getContacts().getUpdatedRows().get(0).setContactId("new-row");
        assertThatThrownBy(() -> service.saveBatch(9L, 101L, 5L, request))
                .isInstanceOf(IllegalArgumentException.class);

        CustomerContactBatchSaveRequestVO request2 = batch();
        request2.getContacts().getDeletedRows().get(0).setContactId("not-a-number");
        assertThatThrownBy(() -> service.saveBatch(9L, 101L, 5L, request2))
                .isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(customerContactService);
    }

    @Test
    void saveBatchRejectsNullRequestOrRows() throws Exception {
        assertThatThrownBy(() -> service.saveBatch(9L, 101L, 5L, null))
                .isInstanceOf(IllegalArgumentException.class);
        CustomerContactBatchSaveRequestVO payload = batch();
        payload.getContacts().setInsertedRows(Collections.singletonList(null));
        assertThatThrownBy(() -> service.saveBatch(9L, 101L, 5L, payload))
                .isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(customerContactService);
    }

    @Test
    void saveBatchActuallyDeletesRowsUnlikeCustomerInfo() throws Exception {
        CustomerContactBatchSaveRequestVO payload = new CustomerContactBatchSaveRequestVO();
        CustomerContactBatchChangeSetVO changes = new CustomerContactBatchChangeSetVO();
        changes.setDeletedRows(Collections.singletonList(row("8", "Kim")));
        payload.setContacts(changes);

        CustomerContactBatchSaveResultVO result = service.saveBatch(9L, 101L, 5L, payload);

        verify(customerContactService).deleteContact(9L, 5L, 8L);
        assertThat(result.getContacts()).isEmpty();
    }

    private CustomerContactBatchSaveRequestVO batch() {
        CustomerContactBatchChangeSetVO changes = new CustomerContactBatchChangeSetVO();
        changes.setInsertedRows(Collections.singletonList(row("new-contact", "Lee")));
        changes.setUpdatedRows(Collections.singletonList(row("12", "Park")));
        changes.setDeletedRows(Collections.singletonList(row("7", "Choi")));
        CustomerContactBatchSaveRequestVO payload = new CustomerContactBatchSaveRequestVO();
        payload.setContacts(changes);
        return payload;
    }

    private CustomerContactChangeVO row(String id, String name) {
        CustomerContactChangeVO row = new CustomerContactChangeVO();
        row.setContactId(id);
        row.setContactName(name);
        row.setGender("M");
        row.setMobilePhone("010-0000-0000");
        row.setUseAt("Y");
        return row;
    }
}
