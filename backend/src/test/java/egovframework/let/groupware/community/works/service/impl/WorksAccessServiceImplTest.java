package egovframework.let.groupware.community.works.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.works.domain.repository.WorksDAO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;

class WorksAccessServiceImplTest {

    private final WorksDAO dao = mock(WorksDAO.class);
    private final WorksAccessServiceImpl service = new WorksAccessServiceImpl(dao);
    private final LoginVO user = new LoginVO();
    private final WorkspaceUserVO me = new WorkspaceUserVO();

    private HttpStatus statusOf(Integer rank, int minLevel) throws Exception {
        when(dao.selectAppLevelRank(anyMap())).thenReturn(rank);
        return assertThrows(ResponseStatusException.class,
                () -> service.requireAppLevel(user, me, 5L, minLevel, "권한 없음")).getStatus();
    }

    @Test
    void nonMemberGets404() throws Exception {
        assertThat(statusOf(null, 1)).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void lowerLevelGets403() throws Exception {
        assertThat(statusOf(1, 2)).isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void enoughLevelReturnsRank() throws Exception {
        when(dao.selectAppLevelRank(anyMap())).thenReturn(3);
        assertThat(service.requireAppLevel(user, me, 5L, 2, "권한 없음")).isEqualTo(3);
    }
}
