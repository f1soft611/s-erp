package egovframework.let.system.tenants.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Scanner;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.junit.jupiter.api.Test;

/** 중앙 DB 변경을 만들면서 테넌트 DB용 SQL을 빠뜨리거나, 되돌릴 수 없는 SQL을 넣지 않게 한다. */
class TenantMigrationCoverageTest {

    private static final Pattern MARKER = Pattern.compile("(?m)^--\\s*tenant:\\s*(.+?)\\s*$");
    private static final Pattern NAME = Pattern.compile("V([1-9]\\d{0,5})__\\w+\\.sql");
    /** 파일 하나를 한 트랜잭션으로 되돌리지 못하게 하는 문장. plpgsql 블록의 BEGIN(세미콜론 없음)은 해당하지 않는다. */
    private static final Pattern BREAKS_TRANSACTION = Pattern.compile("(?i)(?:^|;)\\s*(?:begin(?:\\s+(?:work|transaction))?\\s*;"
            + "|start\\s+transaction\\b|commit\\b|rollback\\b|vacuum\\b)|\\bconcurrently\\b", Pattern.MULTILINE);

    private static final Path TENANT = Paths.get("src/main/resources/db/tenant");

    /** 문제가 없으면 null. */
    static String problemOf(String sql) {
        Matcher marker = MARKER.matcher(sql);
        if (!marker.find()) {
            return "머리 주석에 '-- tenant: V3__이름.sql' 또는 '-- tenant: 불필요 — 이유'가 없습니다.";
        }
        String value = marker.group(1);
        if (value.startsWith("불필요")) {
            return value.replaceFirst("^불필요[\\s—:-]*", "").isEmpty() ? "불필요한 이유를 적어야 합니다." : null;
        }
        Matcher name = NAME.matcher(value);
        if (name.matches() && Integer.parseInt(name.group(1)) >= 3 && Files.exists(TENANT.resolve(value))) {
            return null;
        }
        return "V3 이상의 있는 테넌트 SQL을 적어야 합니다: " + value;
    }

    /** 테넌트 SQL에 넣을 수 없는 내용이면 그 이유. */
    static String unsafe(String sql) {
        String code = sql.replaceAll("(?m)--.*$", "");
        if (BREAKS_TRANSACTION.matcher(code).find()) {
            return "BEGIN/COMMIT/ROLLBACK, CONCURRENTLY, VACUUM 은 넣지 않습니다. 파일 하나가 한 트랜잭션입니다.";
        }
        if (code.contains("current_database") || Pattern.compile("(?m)^\\\\").matcher(code).find()) {
            return "DB 이름 확인과 psql 명령은 넣지 않습니다.";
        }
        return null;
    }

    private static String read(Path file) throws IOException {
        return new String(Files.readAllBytes(file), StandardCharsets.UTF_8);
    }

    /** 테넌트 기준 구조(V1)를 뜰 때 이미 있던 중앙 SQL. 파일 시각이 앞서도 뒤에 들어온 것은 검사 대상이다. */
    private static List<String> baseline() throws IOException {
        List<String> names = new ArrayList<String>();
        try (InputStream stream = TenantMigrationCoverageTest.class.getResourceAsStream("/tenant-baseline-migrations.txt");
                Scanner lines = new Scanner(stream, "UTF-8")) {
            while (lines.hasNextLine()) {
                names.add(lines.nextLine().trim());
            }
        }
        return names;
    }

    @Test
    void theRuleRejectsAForgottenTenantScript() {
        assertThat(problemOf("-- 목적: x\nALTER TABLE a ADD b int;")).isNotNull();
        assertThat(problemOf("-- tenant: V99__missing.sql\n")).isNotNull();
        assertThat(problemOf("-- tenant: V1__baseline.sql\n")).isNotNull();
        assertThat(problemOf("-- tenant: 불필요\n")).isNotNull();
        assertThat(problemOf("-- tenant: 불필요 — 중앙 전용 테이블\r\n")).isNull();
    }

    @Test
    void theRuleRejectsStatementsThatCannotBeRolledBack() {
        for (String sql : Arrays.asList("BEGIN;\nALTER TABLE a ADD b int;", "x; COMMIT;", "commit ;", "ROLLBACK;",
                "START TRANSACTION;", "CREATE INDEX CONCURRENTLY i ON a (b);", "VACUUM a;",
                "SELECT current_database();", "\\connect x")) {
            assertThat(unsafe(sql)).as(sql).isNotNull();
        }
        for (String sql : Arrays.asList("ALTER TABLE a ADD b int;", "-- COMMIT;\nSELECT 1;",
                "DO $$\nBEGIN\n  PERFORM 1;\nEND $$;", "CREATE TABLE t (x int) ON COMMIT DROP;")) {
            assertThat(unsafe(sql)).as(sql).isNull();
        }
    }

    @Test
    void everyNewCentralMigrationSaysWhatTenantDatabasesNeed() throws IOException {
        List<String> known = baseline();
        List<String> problems = new ArrayList<String>();
        try (DirectoryStream<Path> files = Files.newDirectoryStream(Paths.get("../db/migrations"), "*.sql")) {
            for (Path file : files) {
                String name = file.getFileName().toString();
                if (name.endsWith("_rollback.sql") || known.contains(name)) {
                    continue;
                }
                String problem = problemOf(read(file));
                if (problem != null) {
                    problems.add(name + ": " + problem);
                }
            }
        }
        assertThat(problems).isEmpty();
    }

    @Test
    void tenantScriptsAreNumberedInOrderAndCanBeRolledBack() throws IOException {
        List<Integer> versions = new ArrayList<Integer>();
        try (DirectoryStream<Path> files = Files.newDirectoryStream(TENANT)) {
            for (Path file : files) {
                String name = file.getFileName().toString();
                Matcher matcher = NAME.matcher(name);
                assertThat(matcher.matches()).as(name).isTrue();
                int version = Integer.parseInt(matcher.group(1));
                versions.add(version);
                if (version >= 3) {
                    assertThat(unsafe(read(file))).as(name).isNull();
                }
            }
        }
        Collections.sort(versions);
        for (int index = 0; index < versions.size(); index++) {
            assertThat(versions.get(index)).as("1부터 빠짐·중복 없이").isEqualTo(index + 1);
        }
    }
}
