package egovframework.com.common.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Map;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.sales.order.create.domain.model.SalesOrderVO;
import egovframework.let.sales.order.create.domain.repository.SalesOrderDAO;

class DocumentFileAccessServiceImplTest {

    private final SalesOrderDAO dao = mock(SalesOrderDAO.class);
    private final DocumentFileAccessServiceImpl service = new DocumentFileAccessServiceImpl(dao);

    private SalesOrderVO order(String status) {
        SalesOrderVO vo = new SalesOrderVO();
        vo.setStatus(status);
        return vo;
    }

    private void assertStatus(HttpStatus status, org.assertj.core.api.ThrowableAssert.ThrowingCallable action) {
        assertThatThrownBy(action).isInstanceOfSatisfying(ResponseStatusException.class,
            e -> assertThat(e.getStatus()).isEqualTo(status));
    }

    @Test
    @SuppressWarnings("unchecked")
    void 다른_테넌트_수주_첨부는_거부() throws Exception {
        // 다른 테넌트의 수주는 (tenantId, salesOrderId) 조회에서 null 이 된다.
        when(dao.selectOrder(anyMap())).thenReturn(null);

        assertStatus(HttpStatus.NOT_FOUND, () -> service.requireFileAccess(2L, "SALES_ORDER", 5L, false));
        assertStatus(HttpStatus.NOT_FOUND, () -> service.requireFileAccess(2L, "SALES_ORDER", 5L, true));
        ArgumentCaptor<Map> captor = ArgumentCaptor.forClass(Map.class);
        verify(dao, org.mockito.Mockito.atLeastOnce()).selectOrder(captor.capture());
        assertThat(captor.getValue().get("tenantId")).isEqualTo(2L);
        assertThat(captor.getValue().get("salesOrderId")).isEqualTo(5L);
        verify(dao, never()).selectOrderForUpdate(anyMap());
    }

    @Test
    void 없는_수주_첨부는_거부() throws Exception {
        when(dao.selectOrder(anyMap())).thenReturn(null);

        assertStatus(HttpStatus.NOT_FOUND, () -> service.requireFileAccess(1L, "SALES_ORDER", 404L, false));
        assertStatus(HttpStatus.NOT_FOUND, () -> service.requireFileAccess(1L, "SALES_ORDER", null, false));
        assertStatus(HttpStatus.NOT_FOUND, () -> service.requireFileAccess(1L, "sales_order", 0L, true));
    }

    @Test
    void 수주등록_이외_상태에서_업로드_거부() throws Exception {
        for (String status : new String[] {"출하중", "출하완료", "마감"}) {
            when(dao.selectOrder(anyMap())).thenReturn(order(status));
            assertStatus(HttpStatus.CONFLICT, () -> service.requireFileAccess(1L, "SALES_ORDER", 5L, true));
        }
    }

    @Test
    void 수주등록_이외_상태에서_삭제_거부() throws Exception {
        when(dao.selectOrder(anyMap())).thenReturn(order("출하중"));
        assertStatus(HttpStatus.CONFLICT, () -> service.requireFileAccess(1L, "sales_order", 5L, true));
    }

    @Test
    void 수주등록_이외_상태에서도_목록과_다운로드는_허용() throws Exception {
        when(dao.selectOrder(anyMap())).thenReturn(order("출하완료"));
        service.requireFileAccess(1L, "SALES_ORDER", 5L, false);
    }

    @Test
    void 수주등록_상태에서_업로드_삭제_허용() throws Exception {
        when(dao.selectOrder(anyMap())).thenReturn(order("수주등록"));
        service.requireFileAccess(1L, "SALES_ORDER", 5L, true);
        service.requireFileAccess(1L, "SALES_ORDER", 5L, false);
    }

    @Test
    void 다른_소유_유형은_검사하지_않는다() throws Exception {
        service.requireFileAccess(1L, "SALES_ORDER_COMMENT", 5L, true);
        service.requireFileAccess(1L, "NOTICE", 5L, true);
        service.requireFileAccess(1L, null, null, true);
        verify(dao, never()).selectOrder(anyMap());
    }
}
