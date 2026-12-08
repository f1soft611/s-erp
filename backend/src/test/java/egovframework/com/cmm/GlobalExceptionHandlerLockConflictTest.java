package egovframework.com.cmm;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.SQLException;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DeadlockLoserDataAccessException;
import org.springframework.dao.UncategorizedDataAccessException;
import org.springframework.http.ResponseEntity;

/** 교착·직렬화 실패는 500이 아니라 재시도 안내 409로 응답한다. */
class GlobalExceptionHandlerLockConflictTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void deadlockLoserBecomes409WithRetryMessage() {
        ResponseEntity<Map<String, Object>> response = handler
                .handleDataAccessException(new DeadlockLoserDataAccessException("x", new SQLException("deadlock", "40P01")));

        assertThat(response.getStatusCodeValue()).isEqualTo(409);
        assertThat(response.getBody().get("message")).isEqualTo(GlobalExceptionHandler.CONCURRENT_LOCK_MESSAGE);
    }

    @Test
    void wrappedSqlStateIsRecognizedEvenWhenSpringDidNotTranslateIt() {
        DataAccessException wrapped = new UncategorizedDataAccessException("x", new RuntimeException(
                new SQLException("could not serialize", "40001"))) {
            private static final long serialVersionUID = 1L;
        };

        assertThat(handler.handleDataAccessException(wrapped).getStatusCodeValue()).isEqualTo(409);
    }

    @Test
    void otherDataErrorsStayAs500() {
        DataAccessException other = new UncategorizedDataAccessException("x", new SQLException("boom", "23505")) {
            private static final long serialVersionUID = 1L;
        };

        assertThat(handler.handleDataAccessException(other).getStatusCodeValue()).isEqualTo(500);
    }
}
