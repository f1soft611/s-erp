package egovframework.let.system.tenants.sql;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Properties;

import org.junit.jupiter.api.Test;

class TenantSqlPackagingTest {

    /** Flyway 는 테넌트 생성 때만 직접 실행한다. 기동 시 자동 실행되면 운영 DB에 마이그레이션이 걸린다. */
    @Test
    void springBootNeverRunsFlywayOnStartup() throws Exception {
        Properties properties = new Properties();
        try (InputStream stream = Files.newInputStream(Paths.get("src/main/resources/application.properties"))) {
            properties.load(stream);
        }
        assertThat(properties.getProperty("spring.flyway.enabled")).isEqualTo("false");
    }

    /** Flyway 는 INFO 로 DB 주소를 남긴다. 접속 정보는 로그에 남기지 않는다. */
    @Test
    void flywayDoesNotLogTheDatabaseAddress() throws Exception {
        Properties properties = new Properties();
        try (InputStream stream = Files.newInputStream(Paths.get("src/main/resources/application.properties"))) {
            properties.load(stream);
        }
        assertThat(properties.getProperty("logging.level.org.flywaydb")).isEqualTo("WARN");
    }

    /** 빌드의 값 치환(@..@, ${..})이 SQL 내용을 바꾸면 안 된다. */
    @Test
    void tenantSqlIsPackagedByteForByte() throws Exception {
        for (String name : new String[] {"V1__baseline.sql", "V2__seed_common.sql"}) {
            Path source = Paths.get("src/main/resources/db/tenant", name);
            Path packaged = Paths.get("target/classes/db/tenant", name);
            assertThat(Files.readAllBytes(packaged)).as(name).isEqualTo(Files.readAllBytes(source));
        }
        String pom = new String(Files.readAllBytes(Paths.get("pom.xml")), "UTF-8");
        assertThat(pom).contains("<exclude>db/tenant/**</exclude>");
    }
}
