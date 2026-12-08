import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLWarning;
import java.sql.Statement;
import java.util.Properties;
import java.util.regex.Pattern;

/**
 * Dev-DB SQL runner used by scripts/apply-migration.sh (run with `java -cp <pgjdbc> ApplySql.java`).
 * Reads the connection from backend/src/main/resources/application-dev.properties (never prints it)
 * and refuses to run unless current_database() equals the expected DB name.
 *
 * Usage: ApplySql <dev.properties> <expectedDb> --check
 *        ApplySql <dev.properties> <expectedDb> <file.sql>
 * A script with its own BEGIN; ... COMMIT; runs as-is; otherwise it runs in one transaction.
 */
public class ApplySql {
    public static void main(String[] args) throws Exception {
        if (args.length != 3) {
            System.err.println("usage: ApplySql <dev.properties> <expectedDb> (--check | <file.sql>)");
            System.exit(2);
        }
        Properties p = new Properties();
        try (InputStream in = Files.newInputStream(Paths.get(args[0]))) {
            p.load(in);
        }
        String url = p.getProperty("Globals.postgresql.Url");
        String user = p.getProperty("Globals.postgresql.UserName");
        String pass = p.getProperty("Globals.postgresql.Password");
        if (url == null || user == null) {
            throw new IllegalStateException("Globals.postgresql.Url/UserName missing in " + args[0]);
        }
        String expectedDb = args[1];
        // The app wraps the driver with log4jdbc (jdbc:log4jdbc:postgresql:...); use plain pgjdbc here.
        String jdbcUrl = url.trim().replace("jdbc:log4jdbc:", "jdbc:");
        Connection conn;
        try {
            conn = DriverManager.getConnection(jdbcUrl, user.trim(), pass == null ? "" : pass.trim());
        } catch (Exception e) {
            // Do not echo the exception: driver messages can contain the host/URL.
            System.err.println("connect failed: " + e.getClass().getSimpleName());
            System.exit(2);
            return;
        }
        try (Connection c = conn) {
            String db;
            try (Statement s = c.createStatement(); ResultSet rs = s.executeQuery("select current_database()")) {
                rs.next();
                db = rs.getString(1);
            }
            if (!expectedDb.equals(db)) {
                System.err.println("ABORT: connected DB is '" + db + "', expected '" + expectedDb + "'. Nothing executed.");
                System.exit(3);
            }
            System.out.println("target DB: " + db);
            if ("--check".equals(args[2])) {
                return;
            }
            String sql = new String(Files.readAllBytes(Paths.get(args[2])), StandardCharsets.UTF_8);
            boolean ownTx = Pattern.compile("^\\s*BEGIN\\s*;", Pattern.CASE_INSENSITIVE | Pattern.MULTILINE).matcher(sql).find();
            c.setAutoCommit(ownTx);
            try (Statement s = c.createStatement()) {
                s.execute(sql);
                for (SQLWarning w = s.getWarnings(); w != null; w = w.getNextWarning()) {
                    System.out.println("NOTICE: " + w.getMessage());
                }
                if (!ownTx) {
                    c.commit();
                }
            } catch (Exception e) {
                if (!ownTx) {
                    c.rollback();
                }
                System.err.println("FAILED (rolled back): " + e.getMessage());
                System.exit(1);
            }
            System.out.println("applied: " + args[2]);
        }
    }
}
