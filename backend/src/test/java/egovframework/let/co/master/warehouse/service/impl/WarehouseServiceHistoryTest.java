package egovframework.let.co.master.warehouse.service.impl;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import org.egovframe.rte.fdl.idgnr.EgovIdGnrService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import egovframework.let.co.master.warehouse.domain.model.WarehouseSaveRequestVO;
import egovframework.let.co.master.warehouse.domain.model.WarehouseVO;
import egovframework.let.co.master.warehouse.domain.repository.WarehouseDAO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

/** 창고 등록·수정이 업무 변경 이력 공통 서비스를 올바른 인자로 호출하는지 확인한다. */
class WarehouseServiceHistoryTest {

    private static final Long TENANT = 7L;
    private static final Long ACTOR = 9L;

    private final WarehouseDAO dao = mock(WarehouseDAO.class);
    private final EgovIdGnrService idGnrService = mock(EgovIdGnrService.class);
    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private WarehouseServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        service = new WarehouseServiceImpl(dao, idGnrService, history,
                org.mockito.Mockito.mock(egovframework.let.co.master.location.service.LocationService.class));
        when(idGnrService.getNextStringId()).thenReturn("008");
        when(dao.selectWarehouseIdByCode(anyMap())).thenReturn(null);
        when(dao.insertWarehouse(anyMap())).thenReturn(10L);
        when(dao.updateWarehouse(anyMap())).thenReturn(1);
        when(dao.selectLoginCodeByUserId(anyMap())).thenReturn("admin");
    }

    private static WarehouseVO warehouse(String name, String useAt) {
        WarehouseVO vo = new WarehouseVO();
        vo.setWarehouseId(10L);
        vo.setWarehouseCode("008");
        vo.setWarehouseName(name);
        vo.setDeleteLockAt("N");
        vo.setUseAt(useAt);
        return vo;
    }

    private static WarehouseSaveRequestVO payload(String name) {
        WarehouseSaveRequestVO request = new WarehouseSaveRequestVO();
        request.setWarehouseName(name);
        return request;
    }

    @Test
    void createRecordsTheWarehouseWithTheLoginCodeOfTheActor() throws Exception {
        WarehouseVO created = warehouse("신규창고", "Y");
        when(dao.selectWarehouseById(anyMap())).thenReturn(created);

        service.createWarehouse(TENANT, ACTOR, payload("신규창고"));

        verify(history).recordCreate(eq(ChangeDoc.WAREHOUSE), eq(TENANT), eq("admin"), eq(10L), eq("008"), eq(created));
    }

    @Test
    void updateRecordsBeforeAndAfterWithTheLoginCode() throws Exception {
        WarehouseVO before = warehouse("기존창고", "Y");
        WarehouseVO after = warehouse("변경창고", "Y");
        when(dao.selectWarehouseById(anyMap())).thenReturn(before, after);

        service.updateWarehouse(TENANT, ACTOR, 10L, payload("변경창고"));

        verify(history).recordUpdate(eq(ChangeDoc.WAREHOUSE), eq(TENANT), eq("admin"), eq(10L), eq("008"),
                eq(before), eq(after));
    }

    @Test
    void recordsTheUserIdWhenNoLoginCodeIsFound() throws Exception {
        when(dao.selectLoginCodeByUserId(anyMap())).thenReturn(null);
        when(dao.selectWarehouseById(anyMap())).thenReturn(warehouse("신규창고", "Y"));

        service.createWarehouse(TENANT, ACTOR, payload("신규창고"));

        verify(history).recordCreate(eq(ChangeDoc.WAREHOUSE), eq(TENANT), eq("9"), eq(10L), eq("008"), any());
    }

    @Test
    void recordsTheUserIdWhenTheLoginCodeLookupFails() throws Exception {
        when(dao.selectLoginCodeByUserId(anyMap())).thenThrow(new IllegalStateException("조회 오류"));
        when(dao.selectWarehouseById(anyMap())).thenReturn(warehouse("신규창고", "Y"));

        service.createWarehouse(TENANT, ACTOR, payload("신규창고"));

        verify(history).recordCreate(eq(ChangeDoc.WAREHOUSE), eq(TENANT), eq("9"), eq(10L), eq("008"), any());
    }

    @Test
    void doesNotRecordWhenTheSaveIsRejectedBeforeWriting() throws Exception {
        WarehouseSaveRequestVO request = payload("신규창고");
        request.setUseAt("X");

        assertThatThrownBy(() -> service.createWarehouse(TENANT, ACTOR, request))
                .isInstanceOf(IllegalArgumentException.class);

        verifyNoInteractions(history);
    }

    @Test
    void doesNotRecordWhenTheUpdateFindsNoRow() throws Exception {
        when(dao.selectWarehouseById(anyMap())).thenReturn(warehouse("기존창고", "Y"));
        when(dao.updateWarehouse(anyMap())).thenReturn(0);

        assertThatThrownBy(() -> service.updateWarehouse(TENANT, ACTOR, 10L, payload("변경창고")))
                .isInstanceOf(org.springframework.web.server.ResponseStatusException.class);

        verify(history, never()).recordUpdate(any(), any(), anyString(), any(), anyString(), any(), any());
    }
}
