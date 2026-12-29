import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.configuration.FluentConfiguration;

/** 검증용: db/tenant SQL을 앱과 같은 설정(치환 끔)으로 적용한다. 인자: <jdbcUrl> <sqlDir> [목표버전] */
public class TenantSqlRunner {
    public static void main(String[] args) {
        FluentConfiguration config = Flyway.configure()
                .dataSource(args[0], "spike", "")
                .locations("filesystem:" + args[1])
                .placeholderReplacement(false);
        if (args.length > 2) {
            config.target(args[2]);
        }
        System.out.println("executed=" + config.load().migrate().migrationsExecuted);
    }
}
