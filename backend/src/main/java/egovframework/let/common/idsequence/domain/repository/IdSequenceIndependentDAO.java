package egovframework.let.common.idsequence.domain.repository;

import javax.sql.DataSource;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.jdbc.core.JdbcTemplate;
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

    private final JdbcTemplate jdbcTemplate;

    public IdSequenceIndependentDAO(@Qualifier("sequenceDataSource") DataSource sequenceDataSource) {
        this.jdbcTemplate = new JdbcTemplate(sequenceDataSource);
    }

    /** 호출한 업무 트랜잭션과 무관하게 즉시 커밋되는 채번. */
    public Long nextValue(String generatorKey, String scopeKey1, String scopeKey2) {
        return jdbcTemplate.queryForObject(NEXT_VALUE_SQL, Long.class, generatorKey, scopeKey1, scopeKey2);
    }
}
