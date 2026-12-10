package egovframework.let.sales.shipment.delivery.mapper;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

/**
 * 납품 재고 연계 스키마(20261209_002) 계약.
 * 파일 계약 테스트는 항상 실행한다. DB 계약 테스트는 오너가 마이그레이션을 적용한 뒤
 * SALES_DELIVERY_STOCK_SCHEMA_TEST_URL(읽기 전용 접속)을 지정했을 때만 실행하며, 적용 전에는 실패한다.
 */
class SalesDeliveryStockSchemaContractTest {
    private static final String[] FILES = {
            "20261209_002_alter_sales_delivery_stock_link.sql",
            "20261209_002_rollback_sales_delivery_stock_link.sql",
            "20261209_002_change_sales_delivery_stock_link.md"
    };

    @Test
    void migrationDefinesColumnsConstraintsTableAndLedgerTypeInsideCentralGuard() throws Exception {
        String sql = read(Paths.get("..", "docs", "database", "20261209", FILES[0]));
        assertThat(sql).contains("current_database() <> 's-erp_central'", "RAISE EXCEPTION",
                "ADD COLUMN warehouse_id", "stock_status        VARCHAR(10) NOT NULL DEFAULT 'NA'",
                "stock_processed_at", "stock_processed_by",
                "CHECK (stock_status IN ('NA', 'APPLIED', 'PENDING'))",
                "FOREIGN KEY (warehouse_id) REFERENCES public.tb_warehouse",
                "CREATE TABLE public.tb_sales_delivery_lot_dt",
                "lot_id                   BIGINT        NOT NULL",
                "location_code            VARCHAR(50)   NOT NULL DEFAULT ''",
                "delivery_qty > 0",
                "UNIQUE (sales_delivery_detail_id, lot_seq)",
                "REFERENCES public.tb_material_lot (tenant_id, lot_id)",
                "REFERENCES public.tb_warehouse_location (tenant_id, warehouse_id, location_code)",
                "'SALES_DELIVERY'");
    }

    @Test
    void rollbackRefusesWhenSalesDeliveryDataExistsAndRestoresCheck() throws Exception {
        String rollback = read(Paths.get("..", "docs", "database", "20261209", FILES[1]));
        assertThat(rollback).contains("io_type = 'SALES_DELIVERY'", "FROM public.tb_sales_delivery_lot_dt",
                "RAISE EXCEPTION", "DROP TABLE public.tb_sales_delivery_lot_dt", "DROP COLUMN IF EXISTS warehouse_id");
        assertThat(rollback).doesNotContain("'SALES_DELIVERY'))");
        assertThat(rollback.indexOf("RAISE EXCEPTION")).isLessThan(rollback.indexOf("DROP TABLE"));
    }

    @Test
    void docsBackendAndMigrationRunnerCopiesAreIdentical() throws Exception {
        for (String file : FILES) {
            Path docsFile = Paths.get("..", "docs", "database", "20261209", file);
            Path backendFile = Paths.get("DATABASE", "20261209", file);
            assertThat(Files.exists(docsFile)).as("docs " + file).isTrue();
            assertThat(Files.readAllBytes(backendFile)).as("copy of " + file)
                    .containsExactly(Files.readAllBytes(docsFile));
        }
        assertThat(Files.readAllBytes(Paths.get("..", "db", "migrations", "20261209_1100_sales_delivery_stock_link.sql")))
                .containsExactly(Files.readAllBytes(Paths.get("DATABASE", "20261209", FILES[0])));
        assertThat(Files.readAllBytes(Paths.get("..", "db", "migrations", "20261209_1100_sales_delivery_stock_link_rollback.sql")))
                .containsExactly(Files.readAllBytes(Paths.get("DATABASE", "20261209", FILES[1])));
    }

    @Test
    @EnabledIfEnvironmentVariable(named = "SALES_DELIVERY_STOCK_SCHEMA_TEST_URL", matches = "jdbc:postgresql://.+")
    void appliedSchemaMatchesContract() throws Exception {
        try (Connection c = DriverManager.getConnection(System.getenv("SALES_DELIVERY_STOCK_SCHEMA_TEST_URL"),
                System.getenv("SALES_DELIVERY_STOCK_SCHEMA_TEST_USER"),
                System.getenv("SALES_DELIVERY_STOCK_SCHEMA_TEST_PASSWORD"))) {
            c.setReadOnly(true);
            assertThat(one(c, "select current_database()")).isEqualTo("s-erp_central");

            assertThat(column(c, "tb_sales_delivery_dt", "warehouse_id")).isEqualTo("bigint|YES");
            assertThat(column(c, "tb_sales_delivery_dt", "stock_status")).isEqualTo("character varying|NO");
            assertThat(column(c, "tb_sales_delivery_dt", "stock_processed_at")).isEqualTo("timestamp without time zone|YES");
            assertThat(column(c, "tb_sales_delivery_dt", "stock_processed_by")).isEqualTo("character varying|YES");
            assertThat(one(c, "select column_default from information_schema.columns where table_name='tb_sales_delivery_dt' and column_name='stock_status'"))
                    .contains("'NA'");

            assertThat(column(c, "tb_sales_delivery_lot_dt", "sales_delivery_lot_id")).isEqualTo("bigint|NO");
            assertThat(column(c, "tb_sales_delivery_lot_dt", "lot_id")).isEqualTo("bigint|NO");
            assertThat(column(c, "tb_sales_delivery_lot_dt", "location_code")).isEqualTo("character varying|NO");
            assertThat(column(c, "tb_sales_delivery_lot_dt", "delivery_qty")).isEqualTo("numeric|NO");
            assertThat(column(c, "tb_sales_delivery_lot_dt", "lot_seq")).isEqualTo("integer|NO");

            assertThat(constraints(c, "tb_sales_delivery_lot_dt")).contains(
                    "pk_sales_delivery_lot_dt", "uq_sales_delivery_lot_dt_seq", "ck_sales_delivery_lot_dt_qty",
                    "fk_sales_delivery_lot_dt_detail", "fk_sales_delivery_lot_dt_lot", "fk_sales_delivery_lot_dt_location");
            assertThat(constraints(c, "tb_sales_delivery_dt")).contains(
                    "ck_sales_delivery_dt_stock_status", "fk_sales_delivery_dt_warehouse", "uq_sales_delivery_dt_stock_ref");
            assertThat(one(c, "select pg_get_constraintdef(oid) from pg_constraint where conname='ck_stock_ledger_io_type'"))
                    .contains("SALES_DELIVERY");
        }
    }

    private static String column(Connection c, String table, String column) throws Exception {
        try (PreparedStatement ps = c.prepareStatement("select data_type||'|'||is_nullable from information_schema.columns "
                + "where table_schema='public' and table_name=? and column_name=?")) {
            ps.setString(1, table);
            ps.setString(2, column);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? rs.getString(1) : "missing";
            }
        }
    }

    private static List<String> constraints(Connection c, String table) throws Exception {
        List<String> names = new ArrayList<String>();
        try (PreparedStatement ps = c.prepareStatement("select conname from pg_constraint where conrelid = ?::regclass")) {
            ps.setString(1, "public." + table);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    names.add(rs.getString(1));
                }
            }
        }
        return names;
    }

    private static String one(Connection c, String sql) throws Exception {
        try (PreparedStatement ps = c.prepareStatement(sql); ResultSet rs = ps.executeQuery()) {
            return rs.next() ? rs.getString(1) : null;
        }
    }

    private String read(Path path) throws Exception {
        return new String(Files.readAllBytes(path), StandardCharsets.UTF_8);
    }
}
