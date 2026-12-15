package egovframework.let.co.master.commoncode.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Arrays;

import egovframework.let.co.master.commoncode.domain.model.CommonCodeBatchChangeSetVO;
import egovframework.let.co.master.commoncode.domain.model.CommonCodeGroupChangeVO;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.co.master.commoncode.domain.model.CommonCodeBatchItemChangeSetVO;
import egovframework.let.co.master.commoncode.domain.model.CommonCodeBatchSaveRequestVO;
import egovframework.let.co.master.commoncode.domain.model.CommonCodeGroupVO;
import egovframework.let.co.master.commoncode.domain.model.CommonCodeItemChangeVO;
import egovframework.let.co.master.commoncode.domain.model.CommonCodeItemVO;
import egovframework.let.co.master.commoncode.domain.repository.CommonCodeGroupDAO;
import egovframework.let.co.master.commoncode.domain.repository.CommonCodeItemDAO;
import egovframework.let.common.idsequence.service.IdSequenceService;

/**
 * 일괄 저장은 실제 아이템/그룹 서비스를 행마다 호출하므로 잠금 검증이 그대로 적용된다.
 * 금지 변경이 섞이면 409가 전파되고 {@code @Transactional}로 전체가 롤백되어야 한다(롤백은 격리 DB 통합 테스트에서 확인).
 */
class CommonCodeBatchServiceImplLockTest {

    @Mock
    private CommonCodeGroupDAO commonCodeGroupDAO;

    @Mock
    private CommonCodeItemDAO commonCodeItemDAO;

    @Mock
    private IdSequenceService idSequenceService;

    private CommonCodeBatchServiceImpl batchService;

    @BeforeEach
    void setUp() throws Exception {
        MockitoAnnotations.openMocks(this);
        CommonCodeGroupServiceImpl groupService = new CommonCodeGroupServiceImpl(commonCodeGroupDAO);
        CommonCodeItemServiceImpl itemService =
                new CommonCodeItemServiceImpl(commonCodeGroupDAO, commonCodeItemDAO, idSequenceService);
        batchService = new CommonCodeBatchServiceImpl(commonCodeGroupDAO, commonCodeItemDAO, groupService, itemService);

        CommonCodeGroupVO locked = new CommonCodeGroupVO();
        locked.setCommonCodeGroupId(24L);
        locked.setCodeLockYn("Y");
        when(commonCodeGroupDAO.selectGroupById(anyMap())).thenReturn(locked);
        when(commonCodeItemDAO.selectItemIdByCode(anyMap())).thenReturn(null);
        when(commonCodeItemDAO.selectItemById(anyMap())).thenAnswer(invocation -> {
            CommonCodeItemVO existing = new CommonCodeItemVO();
            existing.setGroupId(24L);
            existing.setItemCode("10");
            existing.setItemNm("기존");
            existing.setUseAt("Y");
            return existing;
        });
    }

    @Test
    void mixedAllowedAndForbiddenRowsInLockedGroupPropagateConflict() throws Exception {
        CommonCodeBatchItemChangeSetVO items = new CommonCodeBatchItemChangeSetVO();
        items.setUpdatedRows(Arrays.asList(
                row("5", "10", "이름만 변경", "Y"),
                row("6", "10", "사용여부 변경", "N")));
        CommonCodeBatchSaveRequestVO payload = new CommonCodeBatchSaveRequestVO();
        payload.setItems(items);

        assertThatThrownBy(() -> batchService.saveBatch(1L, payload, false))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        exception -> assertThat(exception.getStatus()).isEqualTo(HttpStatus.CONFLICT));

        verify(commonCodeItemDAO, times(1)).updateItem(anyMap());
    }

    private CommonCodeBatchSaveRequestVO groupLockPayload(String lockYn) {
        CommonCodeGroupChangeVO row = new CommonCodeGroupChangeVO();
        row.setId("24");
        row.setGroupCode("SALES_STATUS");
        row.setGroupNm("영업 상태");
        row.setUseAt("Y");
        row.setCodeLockYn(lockYn);
        CommonCodeBatchChangeSetVO groups = new CommonCodeBatchChangeSetVO();
        groups.setUpdatedRows(Arrays.asList(row));
        CommonCodeBatchSaveRequestVO payload = new CommonCodeBatchSaveRequestVO();
        payload.setGroups(groups);
        return payload;
    }

    private void stubExistingGroupLock(String lockYn) throws Exception {
        CommonCodeGroupVO existing = new CommonCodeGroupVO();
        existing.setCommonCodeGroupId(24L);
        existing.setGroupCode("SALES_STATUS");
        existing.setUseAt("Y");
        existing.setCodeLockYn(lockYn);
        when(commonCodeGroupDAO.selectGroupById(anyMap())).thenReturn(existing);
        when(commonCodeGroupDAO.selectGroupIdByCode(anyMap())).thenReturn(null);
    }

    @Test
    void nonAdminBatchChangingGroupLockIsForbiddenAndWritesNothing() throws Exception {
        stubExistingGroupLock("N");

        assertThatThrownBy(() -> batchService.saveBatch(1L, groupLockPayload("Y"), false))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        exception -> assertThat(exception.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));

        verify(commonCodeGroupDAO, never()).updateGroup(anyMap());
    }

    @Test
    void adminBatchCanUnlockLockedGroup() throws Exception {
        stubExistingGroupLock("Y");

        batchService.saveBatch(1L, groupLockPayload("N"), true);

        verify(commonCodeGroupDAO).updateGroup(org.mockito.ArgumentMatchers.argThat(m -> "N".equals(m.get("codeLockYn"))));
    }

    private CommonCodeItemChangeVO row(String id, String itemCode, String itemNm, String useAt) {
        CommonCodeItemChangeVO row = new CommonCodeItemChangeVO();
        row.setId(id);
        row.setGroupId("24");
        row.setItemCode(itemCode);
        row.setItemNm(itemNm);
        row.setUseAt(useAt);
        row.setSortOrder(0);
        return row;
    }
}
