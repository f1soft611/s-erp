package egovframework.let.hr.department.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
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

import java.lang.reflect.Field;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.hr.department.domain.model.DepartmentSaveRequestVO;
import egovframework.let.hr.department.domain.model.DepartmentVO;
import egovframework.let.hr.department.domain.repository.DepartmentDAO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.HistoryIgnore;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

/** 부서 등록·수정·사용안함·복원이 업무 변경 이력 공통 서비스를 올바른 인자로 호출하는지 확인한다. */
class DepartmentServiceHistoryTest {

    private static final Long TENANT = 7L;
    private static final Long ACTOR = 9L;

    private final DepartmentDAO dao = mock(DepartmentDAO.class);
    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private DepartmentServiceImpl service;

    @BeforeEach
    void setUp() throws Exception {
        service = new DepartmentServiceImpl(dao, history);
        when(dao.insertDepartment(anyMap())).thenReturn(100L);
        when(dao.updateDepartment(anyMap())).thenReturn(1);
        when(dao.updateDepartmentUse(anyMap())).thenReturn(1);
        when(dao.selectLoginCodeByUserId(anyMap())).thenReturn("admin");
    }

    private static DepartmentVO dept(Long id, String name, String useAt) {
        DepartmentVO vo = new DepartmentVO();
        vo.setDepartmentId(id);
        vo.setTenantId(TENANT);
        vo.setDepartmentNm(name);
        vo.setUseAt(useAt);
        return vo;
    }

    private static DepartmentSaveRequestVO payload(String name) {
        DepartmentSaveRequestVO vo = new DepartmentSaveRequestVO();
        vo.setDepartmentNm(name);
        return vo;
    }

    @Test
    void createRecordsTheDepartmentWithTheLoginCodeOfTheActor() throws Exception {
        DepartmentVO created = dept(100L, "영업팀", "Y");
        when(dao.selectDepartmentById(anyMap())).thenReturn(created);

        service.createDepartment(TENANT, ACTOR, payload("영업팀"));

        verify(history).recordCreate(eq(ChangeDoc.DEPARTMENT), eq(TENANT), eq("admin"), eq(100L), eq("영업팀"), eq(created));
    }

    @Test
    void updateRecordsBeforeAndAfterWithTheLoginCode() throws Exception {
        DepartmentVO before = dept(2L, "영업팀", "Y");
        DepartmentVO after = dept(2L, "영업1팀", "Y");
        when(dao.selectDepartmentById(anyMap())).thenReturn(before, after);

        service.updateDepartment(TENANT, ACTOR, 2L, payload("영업1팀"));

        verify(history).recordUpdate(eq(ChangeDoc.DEPARTMENT), eq(TENANT), eq("admin"), eq(2L), eq("영업1팀"),
                eq(before), eq(after));
    }

    @Test
    void deactivatingIsRecordedAsAnUpdateNotADelete() throws Exception {
        DepartmentVO before = dept(2L, "영업팀", "Y");
        DepartmentVO after = dept(2L, "영업팀", "N");
        when(dao.selectDepartmentById(anyMap())).thenReturn(before, after);

        service.changeUse(TENANT, ACTOR, 2L, "N");

        verify(history).recordUpdate(eq(ChangeDoc.DEPARTMENT), eq(TENANT), eq("admin"), eq(2L), eq("영업팀"),
                eq(before), eq(after));
        verify(history, never()).recordDelete(any(), any(), anyString(), any(), anyString(), any());
    }

    @Test
    void restoringIsRecordedAsAnUpdate() throws Exception {
        DepartmentVO before = dept(2L, "영업팀", "N");
        DepartmentVO after = dept(2L, "영업팀", "Y");
        when(dao.selectDepartmentById(anyMap())).thenReturn(before, after);

        service.changeUse(TENANT, ACTOR, 2L, "Y");

        verify(history).recordUpdate(eq(ChangeDoc.DEPARTMENT), eq(TENANT), eq("admin"), eq(2L), eq("영업팀"),
                eq(before), eq(after));
    }

    @Test
    void changeUseWithTheSameValueRecordsNothing() throws Exception {
        when(dao.selectDepartmentById(anyMap())).thenReturn(dept(2L, "영업팀", "Y"));

        service.changeUse(TENANT, ACTOR, 2L, "Y");

        verifyNoInteractions(history);
    }

    @Test
    void deactivatingADepartmentInUseIsRejectedAndNotRecorded() throws Exception {
        when(dao.selectDepartmentById(anyMap())).thenReturn(dept(2L, "영업팀", "Y"));
        when(dao.countActiveUsers(anyMap())).thenReturn(3);

        assertThatThrownBy(() -> service.changeUse(TENANT, ACTOR, 2L, "N"))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatus()).isEqualTo(HttpStatus.CONFLICT));

        verifyNoInteractions(history);
    }

    @Test
    void recordsTheUserIdWhenNoLoginCodeIsFound() throws Exception {
        when(dao.selectLoginCodeByUserId(anyMap())).thenReturn(null);
        when(dao.selectDepartmentById(anyMap())).thenReturn(dept(100L, "영업팀", "Y"));

        service.createDepartment(TENANT, ACTOR, payload("영업팀"));

        verify(history).recordCreate(eq(ChangeDoc.DEPARTMENT), eq(TENANT), eq("9"), eq(100L), eq("영업팀"), any());
    }

    @Test
    void recordsTheUserIdWhenTheLoginCodeLookupFails() throws Exception {
        when(dao.selectLoginCodeByUserId(anyMap())).thenThrow(new IllegalStateException("조회 오류"));
        when(dao.selectDepartmentById(anyMap())).thenReturn(dept(100L, "영업팀", "Y"));

        service.createDepartment(TENANT, ACTOR, payload("영업팀"));

        verify(history).recordCreate(eq(ChangeDoc.DEPARTMENT), eq(TENANT), eq("9"), eq(100L), eq("영업팀"), any());
    }

    @Test
    void doesNotRecordWhenTheSaveIsRejectedBeforeWriting() throws Exception {
        assertThatThrownBy(() -> service.createDepartment(TENANT, ACTOR, payload("   ")))
                .isInstanceOf(IllegalArgumentException.class);

        verifyNoInteractions(history);
    }

    @Test
    void derivedCountsAreExcludedFromTheHistorySnapshot() throws Exception {
        for (String name : new String[] {"childCount", "userCount"}) {
            Field field = DepartmentVO.class.getDeclaredField(name);
            assertThat(field.isAnnotationPresent(HistoryIgnore.class)).as(name).isTrue();
        }
        assertThat(DepartmentVO.class.getDeclaredField("departmentNm").isAnnotationPresent(HistoryIgnore.class)).isFalse();
        assertThat(DepartmentVO.class.getDeclaredField("managerUserNm").isAnnotationPresent(HistoryIgnore.class)).isFalse();
    }
}
