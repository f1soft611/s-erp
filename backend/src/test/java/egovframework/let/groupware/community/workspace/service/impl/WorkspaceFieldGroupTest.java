package egovframework.let.groupware.community.workspace.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import egovframework.let.groupware.community.works.domain.model.WorksOptionVO;
import egovframework.let.groupware.community.works.domain.repository.WorksDAO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceFieldGroupVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceFieldVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;

class WorkspaceFieldGroupTest {

    private final WorkspaceDAO dao = mock(WorkspaceDAO.class);
    private final WorksDAO worksDAO = mock(WorksDAO.class);
    private final WorkspaceFieldSupport support = new WorkspaceFieldSupport(dao, worksDAO);

    private static WorkspaceFieldVO field(long id, String type, String name) {
        WorkspaceFieldVO field = new WorkspaceFieldVO();
        field.setFieldId(id);
        field.setType(type);
        field.setName(name);
        return field;
    }

    private static WorksOptionVO option(String id, String name) {
        WorksOptionVO option = new WorksOptionVO();
        option.setId(id);
        option.setName(name);
        return option;
    }

    private static Map<String, Object> row(Object... pairs) {
        Map<String, Object> row = new HashMap<>();
        for (int i = 0; i < pairs.length; i += 2) {
            row.put((String) pairs[i], pairs[i + 1]);
        }
        return row;
    }

    @Test
    void selectGroupsFollowOptionOrderAndEndWithUnassigned() throws Exception {
        WorkspaceFieldVO kind = field(1, "SELECT", "구분");
        kind.setOptions(Arrays.asList(option("a", "정기"), option("b", "수시")));
        when(dao.countPostsByValue(anyMap())).thenReturn(Arrays.asList(
                row("value", "b", "totalCount", 2L), row("value", "", "totalCount", 1L)));

        List<WorkspaceFieldGroupVO> groups = support.groups(1L, 7L, kind);

        assertThat(groups).extracting(WorkspaceFieldGroupVO::getValue).containsExactly("a", "b", "");
        assertThat(groups).extracting(WorkspaceFieldGroupVO::getLabel).containsExactly("정기", "수시", "미지정");
        assertThat(groups).extracting(WorkspaceFieldGroupVO::getTotalCount).containsExactly(0L, 2L, 1L);
    }

    @Test
    void userGroupsAreSortedByName() throws Exception {
        when(dao.countPostsByValue(anyMap())).thenReturn(Arrays.asList(
                row("value", "9", "totalCount", 1L), row("value", "3", "totalCount", 4L)));
        when(dao.selectGroupUsers(anyMap())).thenReturn(Arrays.asList(
                row("id", 9L, "name", "가담당", "profileImage", "p.png"), row("id", 3L, "name", "하담당")));

        List<WorkspaceFieldGroupVO> groups = support.groups(1L, 7L, field(2, "USER", "담당자"));

        assertThat(groups).extracting(WorkspaceFieldGroupVO::getLabel).containsExactly("가담당", "하담당", "미지정");
        assertThat(groups.get(0).getProfileImage()).isEqualTo("p.png");
    }

    @Test
    void textFieldCannotGroup() {
        assertThatThrownBy(() -> support.groups(1L, 7L, field(3, "TEXT", "업체"))).hasMessageContaining("묶을 수 없는 항목");
    }

    @Test
    void movingUserFillsTheDependentDepartment() throws Exception {
        List<WorkspaceFieldVO> fields = new ArrayList<>(Arrays.asList(field(2, "USER", "담당자"), field(4, "DEPARTMENT", "부서")));
        when(dao.selectUserDepartmentId(anyMap())).thenReturn(5L);
        Map<String, Object> sent = new HashMap<>(Collections.singletonMap("f2", 9));

        support.fillDepartments(1L, fields, sent);

        assertThat(sent).containsEntry("f4", 5L);
        ArgumentCaptor<Map<String, Object>> params = ArgumentCaptor.forClass(Map.class);
        verify(dao).selectUserDepartmentId(params.capture());
        assertThat(params.getValue()).containsEntry("tenantId", 1L).containsEntry("userId", 9L);
    }

    @Test
    void departmentSentByTheUserIsKept() throws Exception {
        Map<String, Object> sent = new HashMap<>();
        sent.put("f2", 9);
        sent.put("f4", 8);

        support.fillDepartments(1L, Arrays.asList(field(2, "USER", "담당자"), field(4, "DEPARTMENT", "부서")), sent);

        assertThat(sent).containsEntry("f4", 8);
        verify(dao, never()).selectUserDepartmentId(any());
    }
}
