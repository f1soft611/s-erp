package egovframework.let.co.master.itempartnerprice.service.impl;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DuplicateKeyException;

import egovframework.let.co.master.itempartnerprice.domain.model.ItemPartnerPriceSaveRequestVO;
import egovframework.let.co.master.itempartnerprice.domain.model.ItemPartnerPriceVO;
import egovframework.let.co.master.itempartnerprice.domain.repository.ItemPartnerPriceDAO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;
import egovframework.let.system.policies.service.SystemPolicyService;

/** 단가 등록·수정·삭제가 거래구분(매입/매출)에 맞는 문서 종류로 변경 이력을 기록하는지 확인한다. */
class ItemPartnerPriceHistoryTest {
    private final ItemPartnerPriceDAO dao = mock(ItemPartnerPriceDAO.class);
    private final SystemPolicyService policy = mock(SystemPolicyService.class);
    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private ItemPartnerPriceServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        service = new ItemPartnerPriceServiceImpl(dao, policy, history);
        when(dao.selectActiveMaterial(anyMap())).thenReturn(new ItemPartnerPriceVO());
        when(dao.selectActiveCustomer(anyMap())).thenReturn(new ItemPartnerPriceVO());
        when(dao.existsCommonCode(anyMap())).thenReturn(true);
        when(dao.selectPriceIdByBusinessKey(anyMap())).thenReturn(null);
        when(dao.selectOverlappingPriceId(anyMap())).thenReturn(null);
    }

    private static ItemPartnerPriceSaveRequestVO payload(String tradeType, String startDt) {
        ItemPartnerPriceSaveRequestVO payload = new ItemPartnerPriceSaveRequestVO();
        payload.setMaterialId(101L);
        payload.setCustomerId(201L);
        payload.setTradeType(tradeType);
        payload.setUnitPrice(new BigDecimal("1250.50"));
        payload.setCurrency("KRW");
        payload.setStartDt(startDt);
        payload.setUseAt("Y");
        return payload;
    }

    private static ItemPartnerPriceVO stored(Long id, String tradeType, String startDt) {
        ItemPartnerPriceVO vo = new ItemPartnerPriceVO();
        vo.setPriceId(id);
        vo.setMaterialId(101L);
        vo.setMaterialCode("000101");
        vo.setCustomerId(201L);
        vo.setCustomerCode("000201");
        vo.setTradeType(tradeType);
        vo.setStartDt(startDt);
        return vo;
    }

    @Test
    void recordsCreateUnderThePurchaseOrSalesDocumentByTradeType() throws Exception {
        ItemPartnerPriceVO purchase = stored(55L, "매입", "2026-10-01");
        when(dao.insertItemPartnerPrice(anyMap())).thenReturn(55L);
        when(dao.selectItemPartnerPriceById(anyMap())).thenReturn(purchase);
        service.createPrice(9L, "101", payload("매입", "2026-10-01"));
        verify(history).recordCreate(eq(ChangeDoc.ITEM_PURCHASE_PRICE), eq(9L), eq("101"), eq(55L),
                eq("000101 / 000201 / 2026-10-01"), eq(purchase));

        ItemPartnerPriceVO sales = stored(56L, "매출", "2026-11-01");
        when(dao.insertItemPartnerPrice(anyMap())).thenReturn(56L);
        when(dao.selectItemPartnerPriceById(anyMap())).thenReturn(sales);
        service.createPrice(9L, "101", payload("매출", "2026-11-01"));
        verify(history).recordCreate(eq(ChangeDoc.ITEM_SALES_PRICE), eq(9L), eq("101"), eq(56L),
                eq("000101 / 000201 / 2026-11-01"), eq(sales));
    }

    @Test
    void recordsTheLoginCodeOfTheActingUserAsTheChanger() throws Exception {
        ItemPartnerPriceVO purchase = stored(55L, "매입", "2026-10-01");
        when(dao.insertItemPartnerPrice(anyMap())).thenReturn(55L);
        when(dao.selectItemPartnerPriceById(anyMap())).thenReturn(purchase);
        when(dao.selectLoginCodeByUserId(anyMap())).thenReturn("admin");

        service.createPrice(9L, "101", payload("매입", "2026-10-01"));

        verify(history).recordCreate(eq(ChangeDoc.ITEM_PURCHASE_PRICE), eq(9L), eq("admin"), eq(55L),
                eq("000101 / 000201 / 2026-10-01"), eq(purchase));
    }

    @Test
    void fallsBackToTheActorWhenTheLoginCodeIsMissing() throws Exception {
        ItemPartnerPriceVO purchase = stored(55L, "매입", "2026-10-01");
        when(dao.insertItemPartnerPrice(anyMap())).thenReturn(55L);
        when(dao.selectItemPartnerPriceById(anyMap())).thenReturn(purchase);
        when(dao.selectLoginCodeByUserId(anyMap())).thenReturn(null);

        service.createPrice(9L, "101", payload("매입", "2026-10-01"));

        verify(history).recordCreate(eq(ChangeDoc.ITEM_PURCHASE_PRICE), eq(9L), eq("101"), eq(55L),
                eq("000101 / 000201 / 2026-10-01"), eq(purchase));
    }

    @Test
    void recordsUpdateWithTheRowReadBeforeTheWriteAndSkipsUnchangedSaves() throws Exception {
        String future = LocalDate.now().plusDays(5).toString();
        ItemPartnerPriceVO before = stored(44L, "매입", future);
        ItemPartnerPriceVO after = stored(44L, "매입", future);
        after.setUnitPrice(new BigDecimal("1250.50"));
        when(dao.selectItemPartnerPriceById(anyMap())).thenReturn(before, after);
        when(dao.updateItemPartnerPrice(anyMap())).thenReturn(1);

        service.updatePrice(9L, "101", 44L, payload("매입", future));

        verify(history).recordUpdate(eq(ChangeDoc.ITEM_PURCHASE_PRICE), eq(9L), eq("101"), eq(44L),
                eq("000101 / 000201 / " + future), eq(before), eq(after));
    }

    @Test
    void doesNotRecordWhenNothingChangedInTheUpdate() throws Exception {
        String future = LocalDate.now().plusDays(5).toString();
        ItemPartnerPriceVO same = stored(44L, "매입", future);
        same.setUnitPrice(new BigDecimal("1250.50"));
        same.setTaxType("TAXABLE");
        same.setVatIncludedAt("N");
        same.setUseAt("Y");
        when(dao.selectItemPartnerPriceById(anyMap())).thenReturn(same);

        ItemPartnerPriceSaveRequestVO request = payload("매입", future);
        service.updatePrice(9L, "101", 44L, request);

        verify(dao, never()).updateItemPartnerPrice(anyMap());
        verifyNoInteractions(history);
    }

    @Test
    void recordsDeleteWithTheRowReadBeforeTheWrite() throws Exception {
        String future = LocalDate.now().plusDays(10).toString();
        ItemPartnerPriceVO before = stored(44L, "매출", future);
        before.setUseAt("Y");
        when(dao.selectItemPartnerPriceById(anyMap())).thenReturn(before);
        when(dao.selectPredecessorPriceId(anyMap())).thenReturn(null);
        when(dao.deleteItemPartnerPrice(anyMap())).thenReturn(1);

        service.deletePrice(9L, " 101 ", 44L);

        verify(history).recordDelete(eq(ChangeDoc.ITEM_SALES_PRICE), eq(9L), eq("101"), eq(44L),
                eq("000101 / 000201 / " + future), eq(before));
    }

    @Test
    void doesNotRecordWhenTheWriteFails() throws Exception {
        String future = LocalDate.now().plusDays(10).toString();
        ItemPartnerPriceVO before = stored(44L, "매입", future);
        before.setUseAt("Y");
        when(dao.selectItemPartnerPriceById(anyMap())).thenReturn(before);
        when(dao.deleteItemPartnerPrice(anyMap())).thenReturn(0);
        assertThatThrownBy(() -> service.deletePrice(9L, "101", 44L)).isInstanceOf(RuntimeException.class);

        when(dao.insertItemPartnerPrice(anyMap())).thenThrow(new DuplicateKeyException("dup"));
        assertThatThrownBy(() -> service.createPrice(9L, "101", payload("매입", "2026-10-01")))
                .isInstanceOf(RuntimeException.class);

        verify(history, never()).recordDelete(any(), any(), any(), any(), any(), any());
        verify(history, never()).recordCreate(any(), any(), any(), any(), any(), any());
    }
}
