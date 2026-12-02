package egovframework.let.co.master.customer.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import egovframework.let.co.master.customer.domain.model.CustomerPickerKind1VO;
import egovframework.let.co.master.customer.domain.model.CustomerPickerVO;
import egovframework.let.co.master.customer.domain.repository.CustomerInfoDAO;
import egovframework.let.co.master.customer.service.CustomerPickerService;

class CustomerPickerServiceImplTest {

    private CustomerInfoDAO dao;
    private CustomerPickerServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        dao = mock(CustomerInfoDAO.class);
        service = new CustomerPickerServiceImpl(dao);
        when(dao.selectCustomerPickerList(anyMap())).thenReturn(Collections.emptyList());
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> capturedParams() throws Exception {
        ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
        verify(dao).selectCustomerPickerList(captor.capture());
        return captor.getValue();
    }

    @Test
    void usesTheTenantAndTheRowLimitAndSkipsEmptyConditions() throws Exception {
        service.listCustomers(9L, null, null, null);

        assertThat(capturedParams()).containsEntry("tenantId", 9L)
                .containsEntry("limit", CustomerPickerService.MAX_ROWS)
                .doesNotContainKeys("keyword", "keywordDigits", "businessKind1", "businessKind1SystemCode");
    }

    @Test
    void blankKeywordAndBlankSystemCodeAreIgnored() throws Exception {
        service.listCustomers(9L, "   ", null, "  ");

        assertThat(capturedParams()).doesNotContainKeys("keyword", "keywordDigits", "businessKind1SystemCode");
    }

    @Test
    void trimsTheKeywordAndAddsDigitsForTheBusinessNumberSearch() throws Exception {
        service.listCustomers(9L, " 303-86 ", null, null);

        assertThat(capturedParams()).containsEntry("keyword", "303-86").containsEntry("keywordDigits", "30386");
    }

    @Test
    void aKeywordWithoutDigitsDoesNotSearchTheBusinessNumber() throws Exception {
        service.listCustomers(9L, "소프트", null, null);

        assertThat(capturedParams()).containsEntry("keyword", "소프트").doesNotContainKey("keywordDigits");
    }

    @Test
    void likeWildcardsInTheKeywordAreEscapedSoTheyMatchLiterally() throws Exception {
        service.listCustomers(9L, "a%b_c\\d", null, null);

        assertThat(capturedParams()).containsEntry("keyword", "a\\%b\\_c\\\\d");
    }

    @Test
    void rejectsAKeywordLongerThan100Characters() {
        assertThatThrownBy(() -> service.listCustomers(9L, new String(new char[101]).replace('\0', 'a'), null, null))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("100자");
    }

    @Test
    void theClassificationIdWinsOverTheSystemCode() throws Exception {
        service.listCustomers(9L, null, 6L, "SALES");

        assertThat(capturedParams()).containsEntry("businessKind1", 6L).doesNotContainKey("businessKind1SystemCode");
    }

    @Test
    void aKnownSystemCodeIsNormalizedAndPassedOn() throws Exception {
        service.listCustomers(9L, null, null, " purchase ");

        assertThat(capturedParams()).containsEntry("businessKind1SystemCode", "PURCHASE").doesNotContainKey("businessKind1");
    }

    @Test
    void rejectsAnUnknownSystemCode() {
        assertThatThrownBy(() -> service.listCustomers(9L, null, null, "VIP"))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("시스템 코드");
    }

    @Test
    void requiresTheTenant() {
        assertThatThrownBy(() -> service.listCustomers(null, null, null, null)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.listKind1Options(null)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void returnsTheDaoRowsAsTheyAre() throws Exception {
        List<CustomerPickerVO> rows = Collections.singletonList(new CustomerPickerVO());
        when(dao.selectCustomerPickerList(anyMap())).thenReturn(rows);

        assertThat(service.listCustomers(9L, null, null, null)).isSameAs(rows);
    }

    @Test
    void listsTheKind1OptionsOfTheTenant() throws Exception {
        List<CustomerPickerKind1VO> options = Collections.singletonList(new CustomerPickerKind1VO());
        when(dao.selectCustomerPickerKind1Options(9L)).thenReturn(options);

        assertThat(service.listKind1Options(9L)).isSameAs(options);
    }
}
