package egovframework.let.common.idsequence.domain.repository;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;

import javax.sql.DataSource;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.jdbc.support.SQLStateSQLExceptionTranslator;
import org.springframework.stereotype.Repository;

/**
 * 채번 전용 DAO. 업무 트랜잭션과 연결 풀이 다른 소형 풀(sequenceDataSource)에서 자동 커밋 한 문장으로 채번한다.
 * 업무 연결을 잡은 채 두 번째 업무 연결을 요청하지 않으므로 풀 고갈 교착이 생기지 않고,
 * 순번 행 잠금은 문장이 끝나는 즉시 풀린다(결번 허용). SQL은 IdSequence 매퍼 nextValue 와 같다.
 */
@Repository("idSequenceIndependentDAO")
public class IdSequenceIndependentDAO {

    static final String NEXT_VALUE_SQL = "INSERT INTO tb_id_sequence (generator_key, scope_key_1, scope_key_2, last_issued_value) "
            + "VALUES (?, ?, ?, 1) "
            + "ON CONFLICT (generator_key, scope_key_1, scope_key_2) DO UPDATE "
            + "SET last_issued_value = tb_id_sequence.last_issued_value + 1, updated_at = CURRENT_TIMESTAMP "
            + "RETURNING last_issued_value";

    private final DataSource sequenceDataSource;

    public IdSequenceIndependentDAO(@Qualifier("sequenceDataSource") DataSource sequenceDataSource) {
        this.sequenceDataSource = sequenceDataSource;
    }

    /**
     * 호출한 업무 트랜잭션과 무관하게 즉시 커밋되는 채번.
     * JdbcTemplate 은 트랜잭션이 끝날 때까지 연결을 쥐고 있어, 풀에서 직접 받고 바로 돌려준다.
     */
    public Long nextValue(String generatorKey, String scopeKey1, String scopeKey2) {
        try (Connection connection = sequenceDataSource.getConnection();
                PreparedStatement statement = connection.prepareStatement(NEXT_VALUE_SQL)) {
            statement.setString(1, generatorKey);
            statement.setString(2, scopeKey1);
            statement.setString(3, scopeKey2);
            try (ResultSet result = statement.executeQuery()) {
                return result.next() ? result.getLong(1) : null;
            }
        } catch (SQLException ex) {
            throw new SQLStateSQLExceptionTranslator().translate("nextValue", NEXT_VALUE_SQL, ex);
        }
    }
}
