package egovframework.let.co.master.commoncode.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.co.master.commoncode.domain.model.CommonCodeGroupVO;
import egovframework.let.co.master.commoncode.domain.model.CommonCodeItemSaveRequestVO;
import egovframework.let.co.master.commoncode.domain.model.CommonCodeItemVO;
import egovframework.let.co.master.commoncode.domain.repository.CommonCodeGroupDAO;
import egovframework.let.co.master.commoncode.domain.repository.CommonCodeItemDAO;
import egovframework.let.common.idsequence.service.IdSequenceService;

class CommonCodeItemServiceImplLockTest {

    private static final String LOCK_MESSAGE = "잠긴 공통코드 그룹은 상세코드를 변경할 수 없습니다.";

    @Mock
    private CommonCodeGroupDAO commonCodeGroupDAO;

    @Mock
    private CommonCodeItemDAO commonCodeItemDAO;

    @Mock
    private IdSequenceService idSequenceService;

    private CommonCodeItemServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        MockitoAnnotations.openMocks(this);
        service = new CommonCodeItemServiceImpl(commonCodeGroupDAO, commonCodeItemDAO, idSequenceService);

        CommonCodeGroupVO lockedGroup = new CommonCodeGroupVO();
        lockedGroup.setCommonCodeGroupId(24L);
        lockedGroup.setCodeLockYn("Y");
        when(commonCodeGroupDAO.selectGroupById(anyMap())).thenReturn(lockedGroup);

        CommonCodeItemVO existing = new CommonCodeItemVO();
        existing.setCommonCodeItemId(5L);
        existing.setGroupId(24L);
        existing.setItemCode("10");
        existing.setItemNm("기존");
        existing.setUseAt("Y");
        existing.setParentItemId(null);
        when(commonCodeItemDAO.selectItemById(anyMap())).thenReturn(existing);
        when(commonCodeItemDAO.selectItemIdByCode(anyMap())).thenReturn(null);
    }

    @Test
    void createItemInLockedGroupIsRejectedWithConflict() throws Exception {
        assertConflict(() -> service.createItem(1L, 24L, payload("20", "신규", "Y", 0, null)));

        verify(commonCodeItemDAO, never()).insertItem(anyMap());
    }

    @Test
    void deleteItemInLockedGroupIsRejectedWithConflict() throws Exception {
        assertConflict(() -> service.deleteItem(1L, 24L, 5L));

        verify(commonCodeItemDAO, never()).deleteItem(anyMap());
    }

    @Test
    void updateItemCodeInLockedGroupIsRejectedWithConflict() throws Exception {
        assertConflict(() -> service.updateItem(1L, 24L, 5L, payload("20", "기존", "Y", 0, null)));

        verify(commonCodeItemDAO, never()).updateItem(anyMap());
    }

    @Test
    void updateItemUseAtInLockedGroupIsRejectedWithConflict() throws Exception {
        assertConflict(() -> service.updateItem(1L, 24L, 5L, payload("10", "기존", "N", 0, null)));

        verify(commonCodeItemDAO, never()).updateItem(anyMap());
    }

    @Test
    void updateItemParentInLockedGroupIsRejectedWithConflictBeforeParentValidation() throws Exception {
        assertConflict(() -> service.updateItem(1L, 24L, 5L, payload("10", "기존", "Y", 0, 3L)));

        verify(commonCodeItemDAO, never()).updateItem(anyMap());
    }

    @Test
    void updateItemNameSortAbbrAndDescriptionInLockedGroupIsAllowed() throws Exception {
        CommonCodeItemSaveRequestVO payload = payload("10", "새 이름", "Y", 7, null);
        payload.setItemNmAbbr("약어");
        payload.setItemDc("새 설명");

        service.updateItem(1L, 24L, 5L, payload);

        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(commonCodeItemDAO).updateItem(params.capture());
        assertThat(params.getValue().get("itemNm")).isEqualTo("새 이름");
        assertThat(params.getValue().get("sortOrder")).isEqualTo(7);
        assertThat(params.getValue().get("itemNmAbbr")).isEqualTo("약어");
        assertThat(params.getValue().get("itemDc")).isEqualTo("새 설명");
        assertThat(params.getValue().get("itemCode")).isEqualTo("10");
        assertThat(params.getValue().get("useAt")).isEqualTo("Y");
    }

    @Test
    void updateItemWithOmittedCodeInLockedGroupKeepsExistingCodeAndIsAllowed() throws Exception {
        service.updateItem(1L, 24L, 5L, payload(null, "새 이름", "Y", 0, null));

        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(commonCodeItemDAO).updateItem(params.capture());
        assertThat(params.getValue().get("itemCode")).isEqualTo("10");
    }

    @Test
    void updateItemUseAtIsNormalizedBeforeComparisonInLockedGroup() throws Exception {
        service.updateItem(1L, 24L, 5L, payload("10", "기존", "y", 0, null));
        verify(commonCodeItemDAO).updateItem(anyMap());

        assertConflict(() -> service.updateItem(1L, 24L, 5L, payload("10", "기존", "n", 0, null)));
    }

    @Test
    void unlockedGroupStillAllowsCreateAndDelete() throws Exception {
        CommonCodeGroupVO unlocked = new CommonCodeGroupVO();
        unlocked.setCommonCodeGroupId(24L);
        unlocked.setCodeLockYn("N");
        when(commonCodeGroupDAO.selectGroupById(anyMap())).thenReturn(unlocked);
        when(commonCodeItemDAO.insertItem(anyMap())).thenReturn(5L);

        service.createItem(1L, 24L, payload("20", "신규", "Y", 0, null));
        service.deleteItem(1L, 24L, 5L);

        verify(commonCodeItemDAO).insertItem(anyMap());
        verify(commonCodeItemDAO).deleteItem(anyMap());
    }

    private void assertConflict(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call)
                .isInstanceOfSatisfying(ResponseStatusException.class, exception -> {
                    assertThat(exception.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(exception.getReason()).isEqualTo(LOCK_MESSAGE);
                });
    }

    private CommonCodeItemSaveRequestVO payload(
            String itemCode, String itemNm, String useAt, Integer sortOrder, Long parentItemId) {
        CommonCodeItemSaveRequestVO payload = new CommonCodeItemSaveRequestVO();
        payload.setItemCode(itemCode);
        payload.setItemNm(itemNm);
        payload.setUseAt(useAt);
        payload.setSortOrder(sortOrder);
        payload.setParentItemId(parentItemId);
        return payload;
    }
}
