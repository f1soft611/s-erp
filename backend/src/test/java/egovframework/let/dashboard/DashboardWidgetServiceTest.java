package egovframework.let.dashboard;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

import java.util.Arrays;
import java.util.Collections;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;

import egovframework.com.cmm.LoginVO;
import egovframework.let.dashboard.domain.model.DashboardWidgetListVO;
import egovframework.let.dashboard.domain.model.DashboardWidgetVO;
import egovframework.let.dashboard.domain.repository.DashboardWidgetDAO;
import egovframework.let.dashboard.service.impl.DashboardWidgetServiceImpl;

class DashboardWidgetServiceTest {
    private final DashboardWidgetDAO dao = mock(DashboardWidgetDAO.class);
    private final DashboardWidgetServiceImpl service = new DashboardWidgetServiceImpl(dao);
    private LoginVO user;

    @BeforeEach
    void setUp() {
        user = new LoginVO();
        user.setTenantId(71L);
        user.setUniqId("9");
    }

    @Test
    void rejectsMissingOrNonNumericUserBeforeAnyQuery() {
        assertThatThrownBy(() -> service.list(null)).hasMessageContaining("401");
        user.setUniqId("abc");
        assertThatThrownBy(() -> service.save(user, request(widget("gw.todo", 0, 0))))
                .hasMessageContaining("401");
        verifyNoInteractions(dao);
    }

    @Test
    void rejectsInvalidSettingsWithoutDeletingSavedOnes() {
        for (DashboardWidgetListVO invalid : Arrays.asList(
                null,
                new DashboardWidgetListVO(null),
                new DashboardWidgetListVO(Collections.nCopies(101, widget("gw.todo", 0, 0))),
                request(widget("GW todo", 0, 0)),
                request(widget("gw.todo", 3, 0)),
                request(widget("gw.todo", 0, -1)),
                request(widget("gw.todo", 0, 200)),
                request(new DashboardWidgetVO("gw.todo", 0, 0, null)),
                request(widget("gw.todo", 0, 0), widget("gw.todo", 1, 0)))) {
            assertThatThrownBy(() -> service.save(user, invalid)).hasMessageContaining("400");
        }
        verifyNoInteractions(dao);
    }

    @Test
    void replacesOnlyTheSignedInUsersSettings() throws Exception {
        DashboardWidgetVO todo = widget("gw.todo", 0, 1);
        DashboardWidgetVO trend = widget("sales.trend", 1, 3);

        service.save(user, request(todo, trend));

        InOrder order = inOrder(dao);
        order.verify(dao).deleteWidgets(71L, 9L);
        order.verify(dao).insertWidget(71L, 9L, todo);
        order.verify(dao).insertWidget(71L, 9L, trend);
        order.verify(dao).selectWidgets(71L, 9L);
    }

    private static DashboardWidgetVO widget(String key, int x, int y) {
        return new DashboardWidgetVO(key, x, y, true);
    }

    private static DashboardWidgetListVO request(DashboardWidgetVO... widgets) {
        return new DashboardWidgetListVO(Arrays.asList(widgets));
    }
}
