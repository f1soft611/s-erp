package egovframework.let.materials.lot.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.materials.lot.domain.model.MaterialLotSourceVO;
import egovframework.let.materials.lot.domain.model.MaterialLotVO;
import egovframework.let.materials.lot.domain.repository.MaterialLotDAO;

/** LOT 채번 서비스. 사양서 20261202_002 1~3절. */
class MaterialLotServiceImplTest {

    private static final Long TENANT = 1L;
    private static final Long MATERIAL = 10L;
    private static final LocalDate MADE = LocalDate.of(2026, 11, 20);
    private static final LocalDate RECEIPT = LocalDate.of(2026, 12, 2);
    private static final String USER = "receiver01";

    private MaterialLotDAO dao;
    private MaterialLotSequenceIssuer issuer;
    private MaterialLotServiceImpl service;

    @BeforeEach
    void setUp() {
        dao = mock(MaterialLotDAO.class);
        issuer = mock(MaterialLotSequenceIssuer.class);
        service = new MaterialLotServiceImpl(dao, issuer);
    }

    @Test
    void managedMaterialGetsNewLotWithAbbrDateAndSequence() throws Exception {
        when(dao.selectLotSource(anyMap())).thenReturn(source("Y", "R", "MONTH", 6));
        when(issuer.next(TENANT, "R", RECEIPT)).thenReturn(1L);
        when(dao.insertLot(anyMap())).thenReturn(500L);

        MaterialLotVO lot = service.issueLot(TENANT, MATERIAL, MADE, RECEIPT, USER);

        assertThat(lot.getLotId()).isEqualTo(500L);
        assertThat(lot.getLotNo()).isEqualTo("R2026C20001");
        assertThat(lot.isCreated()).isTrue();
        assertThat(lot.getExpireDt()).isEqualTo(LocalDate.of(2027, 5, 20));
        verify(dao).insertLot(argThat(p -> "R2026C20001".equals(p.get("lotNo")) && MADE.equals(p.get("manufactureDt"))
                && LocalDate.of(2027, 5, 20).equals(p.get("expireDt")) && RECEIPT.equals(p.get("receiptDt"))
                && USER.equals(p.get("actorId")) && TENANT.equals(p.get("tenantId")) && MATERIAL.equals(p.get("materialId"))));
        verify(dao, never()).insertFixedLotIfAbsent(anyMap());
    }

    @Test
    void managedMaterialWithoutAbbrIsRejected() throws Exception {
        when(dao.selectLotSource(anyMap())).thenReturn(source("Y", "  ", "NONE", null));

        assertThatThrownBy(() -> service.issueLot(TENANT, MATERIAL, MADE, RECEIPT, USER))
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatus()).isEqualTo(HttpStatus.CONFLICT));
        verify(issuer, never()).next(any(), any(), any());
    }

    @Test
    void managedSequenceOverflowIsRejected() throws Exception {
        when(dao.selectLotSource(anyMap())).thenReturn(source("Y", "R", "NONE", null));
        when(issuer.next(TENANT, "R", RECEIPT)).thenReturn(MaterialLotNoRule.MAX_SEQUENCE + 1);

        assertThatThrownBy(() -> service.issueLot(TENANT, MATERIAL, MADE, RECEIPT, USER))
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatus()).isEqualTo(HttpStatus.CONFLICT));
        verify(dao, never()).insertLot(anyMap());
    }

    @Test
    void managedLotNumberCollisionIsConflict() throws Exception {
        when(dao.selectLotSource(anyMap())).thenReturn(source("Y", "R", "NONE", null));
        when(issuer.next(TENANT, "R", RECEIPT)).thenReturn(2L);
        when(dao.insertLot(anyMap())).thenThrow(new DuplicateKeyException("dup"));

        assertThatThrownBy(() -> service.issueLot(TENANT, MATERIAL, MADE, RECEIPT, USER))
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatus()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void enteredExpireDateWinsOverTheItemRuleAndIsStoredOnTheLot() throws Exception {
        when(dao.selectLotSource(anyMap())).thenReturn(source("Y", "R", "MONTH", 6));
        when(issuer.next(TENANT, "R", RECEIPT)).thenReturn(1L);
        when(dao.insertLot(anyMap())).thenReturn(500L);
        LocalDate entered = LocalDate.of(2026, 12, 31);

        MaterialLotVO lot = service.issueLot(TENANT, MATERIAL, MADE, entered, RECEIPT, USER);

        assertThat(lot.getExpireDt()).isEqualTo(entered);
        verify(dao).insertLot(argThat(p -> entered.equals(p.get("expireDt"))));
    }

    @Test
    void expireDateIsStillDerivedFromTheItemRuleWhenNotEntered() throws Exception {
        when(dao.selectLotSource(anyMap())).thenReturn(source("Y", "R", "MONTH", 6));
        when(issuer.next(TENANT, "R", RECEIPT)).thenReturn(1L);
        when(dao.insertLot(anyMap())).thenReturn(500L);

        assertThat(service.issueLot(TENANT, MATERIAL, MADE, null, RECEIPT, USER).getExpireDt())
                .isEqualTo(LocalDate.of(2027, 5, 20));
    }

    @Test
    void syncManagedLotDatesUpdatesByLotNoAndIgnoresBlankLotNo() throws Exception {
        service.syncManagedLotDates(TENANT, " R2026C20001 ", MADE, LocalDate.of(2026, 12, 31), USER);
        verify(dao).updateManagedLotDates(argThat(p -> "R2026C20001".equals(p.get("lotNo"))
                && MADE.equals(p.get("manufactureDt")) && LocalDate.of(2026, 12, 31).equals(p.get("expireDt"))));
        service.syncManagedLotDates(TENANT, " ", MADE, null, USER);
        verify(dao, org.mockito.Mockito.times(1)).updateManagedLotDates(anyMap());
    }

    @Test
    void unmanagedMaterialCreatesFixedLotOnFirstCall() throws Exception {
        when(dao.selectLotSource(anyMap())).thenReturn(source("N", "R", "MONTH", 6));
        when(dao.insertFixedLotIfAbsent(anyMap())).thenReturn(700L);

        MaterialLotVO lot = service.issueLot(TENANT, MATERIAL, MADE, RECEIPT, USER);

        assertThat(lot.getLotNo()).isEqualTo("X000123");
        assertThat(lot.getLotId()).isEqualTo(700L);
        assertThat(lot.isCreated()).isTrue();
        assertThat(lot.getManufactureDt()).isNull();
        assertThat(lot.getExpireDt()).isNull();
        verify(dao).insertFixedLotIfAbsent(argThat(p -> "X000123".equals(p.get("lotNo")) && p.get("manufactureDt") == null
                && p.get("expireDt") == null && RECEIPT.equals(p.get("receiptDt"))));
        verify(issuer, never()).next(any(), any(), any());
    }

    @Test
    void unmanagedMaterialReusesExistingFixedLotWithoutLocking() throws Exception {
        when(dao.selectLotSource(anyMap())).thenReturn(source(null, "R", "NONE", null));
        when(dao.insertFixedLotIfAbsent(anyMap())).thenReturn(null);
        when(dao.selectLotByNo(anyMap())).thenReturn(existing(700L, MATERIAL, "X000123", LocalDate.of(2026, 11, 1)));

        MaterialLotVO lot = service.issueLot(TENANT, MATERIAL, MADE, RECEIPT, USER);

        assertThat(lot.getLotId()).isEqualTo(700L);
        assertThat(lot.isCreated()).isFalse();
        assertThat(lot.getReceiptDt()).isEqualTo(LocalDate.of(2026, 11, 1));
        verify(dao, never()).markFirstReceipt(anyMap());
    }

    @Test
    void reservedFixedLotGetsFirstReceiptDateOnce() throws Exception {
        when(dao.selectLotSource(anyMap())).thenReturn(source("N", "R", "NONE", null));
        when(dao.insertFixedLotIfAbsent(anyMap())).thenReturn(null);
        when(dao.selectLotByNo(anyMap())).thenReturn(existing(700L, MATERIAL, "X000123", null));

        MaterialLotVO lot = service.issueLot(TENANT, MATERIAL, MADE, RECEIPT, USER);

        assertThat(lot.getReceiptDt()).isEqualTo(RECEIPT);
        verify(dao).markFirstReceipt(argThat(p -> Long.valueOf(700L).equals(p.get("lotId")) && RECEIPT.equals(p.get("receiptDt"))));
    }

    @Test
    void fixedLotOwnedByAnotherMaterialIsConflict() throws Exception {
        when(dao.selectLotSource(anyMap())).thenReturn(source("N", "R", "NONE", null));
        when(dao.insertFixedLotIfAbsent(anyMap())).thenReturn(null);
        when(dao.selectLotByNo(anyMap())).thenReturn(existing(700L, 99L, "X000123", RECEIPT));

        assertThatThrownBy(() -> service.issueLot(TENANT, MATERIAL, MADE, RECEIPT, USER))
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatus()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void missingMaterialIsNotFound() throws Exception {
        when(dao.selectLotSource(anyMap())).thenReturn(null);

        assertThatThrownBy(() -> service.issueLot(TENANT, MATERIAL, MADE, RECEIPT, USER))
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void requiredParametersAreValidated() {
        assertBadRequest(null, MATERIAL, RECEIPT, USER);
        assertBadRequest(TENANT, null, RECEIPT, USER);
        assertBadRequest(TENANT, MATERIAL, null, USER);
        assertBadRequest(TENANT, MATERIAL, RECEIPT, " ");
        StringBuilder longId = new StringBuilder();
        for (int i = 0; i < 101; i++) {
            longId.append('a');
        }
        assertBadRequest(TENANT, MATERIAL, RECEIPT, longId.toString());
    }

    @Test
    void manufactureDateAfterReceiptIsRejected() {
        assertThatThrownBy(() -> service.issueLot(TENANT, MATERIAL, RECEIPT.plusDays(1), RECEIPT, USER))
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    void sourceLookupUsesTenantAndMaterial() throws Exception {
        when(dao.selectLotSource(anyMap())).thenReturn(source("N", "R", "NONE", null));
        when(dao.insertFixedLotIfAbsent(anyMap())).thenReturn(1L);

        service.issueLot(TENANT, MATERIAL, null, RECEIPT, USER);

        verify(dao).selectLotSource(argThat(p -> TENANT.equals(p.get("tenantId")) && MATERIAL.equals(p.get("materialId"))));
        verify(issuer, never()).next(eq(TENANT), any(), any());
    }

    private void assertBadRequest(Long tenantId, Long materialId, LocalDate receiptDt, String user) {
        assertThatThrownBy(() -> service.issueLot(tenantId, materialId, null, receiptDt, user))
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    private static MaterialLotSourceVO source(String lotManagementAt, String abbr, String expiryStatus, Integer expiryCount) {
        MaterialLotSourceVO vo = new MaterialLotSourceVO();
        vo.setMaterialId(MATERIAL);
        vo.setMaterialCode("000123");
        vo.setLotManagementAt(lotManagementAt);
        vo.setItemAbbr(abbr);
        vo.setExpiryedStatus(expiryStatus);
        vo.setExpiryedCount(expiryCount);
        return vo;
    }

    private static MaterialLotVO existing(Long lotId, Long materialId, String lotNo, LocalDate receiptDt) {
        MaterialLotVO vo = new MaterialLotVO();
        vo.setLotId(lotId);
        vo.setMaterialId(materialId);
        vo.setLotNo(lotNo);
        vo.setReceiptDt(receiptDt);
        return vo;
    }
}
