package egovframework.let.hr.employee.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Arrays;
import java.util.Base64;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.common.idsequence.service.IdSequenceService;
import egovframework.let.hr.common.ResidentNumberCipher;
import egovframework.let.hr.employee.domain.model.EmployeeSaveRequestVO;
import egovframework.let.hr.employee.domain.model.EmployeeVO;
import egovframework.let.hr.employee.domain.repository.EmployeeDAO;
import egovframework.let.hr.order.service.HrOrderHistoryRecorder;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.HistoryIgnore;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

/** 사원 등록·수정이 업무 변경 이력 공통 서비스를 올바른 인자로 호출하는지 확인한다. */
class EmployeeServiceHistoryTest {

    private static final Long TENANT = 7L;
    private static final Long ACTOR = 1L;

    private final EmployeeDAO dao = mock(EmployeeDAO.class);
    private final IdSequenceService idSequenceService = mock(IdSequenceService.class);
    private final HrOrderHistoryRecorder recorder = mock(HrOrderHistoryRecorder.class);
    private final SystemChangeHistoryService history = mock(SystemChangeHistoryService.class);
    private EmployeeServiceImpl service;

    private static String key() {
        byte[] bytes = new byte[32];
        Arrays.fill(bytes, (byte) 5);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    @BeforeEach
    void setUp() throws Exception {
        service = new EmployeeServiceImpl(dao, idSequenceService, new ResidentNumberCipher(key(), "v1"), recorder, history);
        when(dao.existsActiveDepartment(anyMap())).thenReturn(true);
        when(dao.existsCommonCodeItem(anyMap())).thenReturn(true);
        when(dao.existsLevel(anyMap())).thenReturn(true);
        when(dao.insertEmployee(anyMap())).thenReturn(100L);
        when(dao.updateEmployee(anyMap())).thenReturn(1);
        when(idSequenceService.nextValue(anyString(), anyString(), anyString())).thenReturn(1L);
        when(dao.selectLoginCodeByUserId(anyMap())).thenReturn("admin");
        when(dao.selectEmployeeById(anyMap())).thenReturn(employee(100L, "261101", "홍길동"));
    }

    private static EmployeeVO employee(Long userId, String employeeNo, String name) {
        EmployeeVO vo = new EmployeeVO();
        vo.setUserId(userId);
        vo.setEmployeeNo(employeeNo);
        vo.setUserNm(name);
        vo.setRealUserAt("N");
        return vo;
    }

    private static EmployeeSaveRequestVO payload() {
        EmployeeSaveRequestVO vo = new EmployeeSaveRequestVO();
        vo.setUserNm("홍길동");
        vo.setDepartmentId(3L);
        vo.setPositionCode("STAFF");
        vo.setEmploymentTypeCode("REGULAR");
        vo.setJoinDt("2026-11-05");
        return vo;
    }

    @Test
    void createRecordsTheEmployeeWithTheLoginCodeOfTheActor() throws Exception {
        EmployeeVO created = employee(100L, "261101", "홍길동");
        when(dao.selectEmployeeById(anyMap())).thenReturn(created);

        service.createEmployee(TENANT, ACTOR, payload());

        verify(history).recordCreate(eq(ChangeDoc.EMPLOYEE), eq(TENANT), eq("admin"), eq(100L), eq("261101"), eq(created));
    }

    @Test
    void createUsesTheNameAsTheDocumentNumberWhenThereIsNoEmployeeNo() throws Exception {
        when(dao.selectEmployeeById(anyMap())).thenReturn(employee(100L, null, "홍길동"));

        service.createEmployee(TENANT, ACTOR, payload());

        verify(history).recordCreate(eq(ChangeDoc.EMPLOYEE), eq(TENANT), eq("admin"), eq(100L), eq("홍길동"), any());
    }

    @Test
    void updateRecordsBeforeAndAfterWithTheLoginCode() throws Exception {
        EmployeeVO before = employee(100L, "261101", "홍길동");
        EmployeeVO after = employee(100L, "261101", "홍길동");
        after.setMobileNo("010-1234-5678");
        when(dao.selectEmployeeById(anyMap())).thenReturn(before, after);

        service.updateEmployee(TENANT, ACTOR, 100L, payload());

        verify(history).recordUpdate(eq(ChangeDoc.EMPLOYEE), eq(TENANT), eq("admin"), eq(100L), eq("261101"),
                eq(before), eq(after));
    }

    @Test
    void theHrOrderPathStillRecordsTheCommonHistoryButNotTheOwnDirectEditHistory() throws Exception {
        EmployeeVO before = employee(100L, "261101", "홍길동");
        EmployeeVO after = employee(100L, "261101", "홍길동");
        when(dao.selectEmployeeById(anyMap())).thenReturn(before, after);

        service.updateEmployee(TENANT, ACTOR, 100L, payload(), false);

        verify(history).recordUpdate(eq(ChangeDoc.EMPLOYEE), eq(TENANT), eq("admin"), eq(100L), eq("261101"),
                eq(before), eq(after));
        verify(recorder, never()).recordDirectEdit(anyLong(), anyLong(), any(), any());
    }

    @Test
    void aDirectEditKeepsRecordingTheOwnHistoryAsWell() throws Exception {
        EmployeeVO before = employee(100L, "261101", "홍길동");
        EmployeeVO after = employee(100L, "261101", "홍길동");
        when(dao.selectEmployeeById(anyMap())).thenReturn(before, after);

        service.updateEmployee(TENANT, ACTOR, 100L, payload());

        verify(recorder).recordDirectEdit(TENANT, ACTOR, before, after);
        verify(history).recordUpdate(any(), anyLong(), anyString(), anyLong(), anyString(), any(), any());
    }

    @Test
    void theActorFallsBackToTheUserIdWhenNoLoginCodeIsFoundOrTheLookupFails() throws Exception {
        when(dao.selectLoginCodeByUserId(anyMap())).thenReturn(null);
        service.createEmployee(TENANT, ACTOR, payload());
        verify(history).recordCreate(any(), eq(TENANT), eq("1"), eq(100L), anyString(), any());

        clearInvocations(history);
        when(dao.selectLoginCodeByUserId(anyMap())).thenThrow(new IllegalStateException("db"));
        service.createEmployee(TENANT, ACTOR, payload());
        verify(history).recordCreate(any(), eq(TENANT), eq("1"), eq(100L), anyString(), any());
    }

    @Test
    void theLoginCodeLookupUsesTheNumericUserIdAndTheTenant() throws Exception {
        service.createEmployee(TENANT, ACTOR, payload());

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
        verify(dao).selectLoginCodeByUserId(captor.capture());
        assertThat(captor.getValue()).containsEntry("tenantId", TENANT).containsEntry("userId", ACTOR);
        assertThat(captor.getValue().get("userId")).isInstanceOf(Long.class);
    }

    @Test
    void nothingIsRecordedWhenTheSaveFails() throws Exception {
        when(dao.insertEmployee(anyMap())).thenThrow(new IllegalStateException("insert failed"));
        assertThatThrownBy(() -> service.createEmployee(TENANT, ACTOR, payload())).isInstanceOf(IllegalStateException.class);

        when(dao.updateEmployee(anyMap())).thenReturn(0);
        assertThatThrownBy(() -> service.updateEmployee(TENANT, ACTOR, 100L, payload()))
                .isInstanceOf(ResponseStatusException.class);

        verifyNoInteractions(history);
    }

    @Test
    void sensitiveAndDisplayOnlyFieldsAreMarkedAsHistoryIgnore() throws Exception {
        for (String field : new String[] {"residentNoMasked", "photoImage", "loginId", "loginCode", "loginUseAt",
                "employmentStatus", "departmentManagerYn"}) {
            assertThat(EmployeeVO.class.getDeclaredField(field).isAnnotationPresent(HistoryIgnore.class))
                    .as(field).isTrue();
        }
        for (String field : new String[] {"userNm", "employeeNo", "departmentId", "positionCode", "mobileNo",
                "homePhoneNo", "emailAddr", "address", "birthDt"}) {
            assertThat(EmployeeVO.class.getDeclaredField(field).isAnnotationPresent(HistoryIgnore.class))
                    .as(field).isFalse();
        }
    }
}
