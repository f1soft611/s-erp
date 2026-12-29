package egovframework.let.system.tenants.service;

import java.sql.SQLException;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.system.tenants.domain.model.SystemTenantDbVO;
import egovframework.let.system.tenants.domain.model.TenantMigrationResultVO;
import egovframework.let.system.tenants.domain.repository.SystemTenantDbDAO;

/** 테넌트 DB에 새 SQL을 적용한다. 중앙 DB는 대상이 아니다. */
@Service
public class TenantMigrationService {

    private static final Logger LOGGER = LoggerFactory.getLogger(TenantMigrationService.class);

    private final SystemTenantDbDAO dao;
    private final TenantDbProvisioner provisioner;
    private final TenantMigrationFiles files;

    public TenantMigrationService(SystemTenantDbDAO dao, TenantDbProvisioner provisioner, TenantMigrationFiles files) {
        this.dao = dao;
        this.provisioner = provisioner;
        this.files = files;
    }

    public TenantMigrationResultVO migrate(Long tenantId) throws Exception {
        SystemTenantDbVO row = dao.selectTenantDb(tenantId);
        if (row == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "테넌트를 찾을 수 없습니다.");
        }
        if (row.isCentral() || !"NORMAL".equals(row.getDbStatus()) || !row.getDbName().matches("serp_t\\d{10}")) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "생성이 끝난 전용 DB만 마이그레이션할 수 있습니다.");
        }

        Exception failure = null;
        try {
            provisioner.migrate(row.getDbName());
        } catch (Exception ex) {
            failure = ex;
            log("migration", tenantId, ex);
        }

        TenantMigrationResultVO result = new TenantMigrationResultVO();
        result.setTenantId(tenantId);
        String version;
        try {
            version = provisioner.currentVersion(row.getDbName());
            dao.updateAppliedVersion(tenantId, version);
        } catch (Exception ex) {
            // 읽지 못한 값으로 기록을 덮어쓰지 않는다.
            log("version check", tenantId, ex);
            result.setAppliedVersion(row.getAppliedVersion());
            result.setPendingCount(files.pendingCount(row.getAppliedVersion()));
            result.setMessage("적용 결과를 확인하지 못했습니다. DB 상태를 확인한 뒤 다시 적용해 주세요.");
            return result;
        }
        result.setSuccess(failure == null);
        result.setAppliedVersion(version);
        result.setPendingCount(files.pendingCount(version));
        if (failure != null) {
            result.setMessage(reason(failure, version));
        }
        return result;
    }

    /** 화면에 보여 줄 실패 사유. 드라이버 메시지는 옮기지 않는다. */
    private String reason(Exception failure, String version) {
        String message = String.valueOf(failure.getMessage());
        if (message.contains("advisory lock")) {
            return "다른 곳에서 적용 중일 수 있습니다. 잠시 후 목록을 다시 조회해 주세요.";
        }
        if (message.startsWith("Validate failed")) {
            return "적용 이력과 배포 파일이 맞지 않습니다. 서버 로그를 확인해 주세요.";
        }
        if ("55P03".equals(sqlState(failure))) {
            return "테넌트가 테이블을 사용 중이라 적용하지 못했습니다. 잠시 후 다시 적용해 주세요.";
        }
        Integer failed = files.nextAfter(version);
        return (failed == null ? "" : "V" + failed + " ") + "적용에 실패했습니다. 서버 로그를 확인해 주세요.";
    }

    /** 드라이버 메시지에는 접속 정보나 행 값이 들어갈 수 있어 종류와 SQL 상태만 남긴다. */
    private static void log(String step, Long tenantId, Exception ex) {
        LOGGER.error("tenant database {} failed: tenantId={}, error={}, sqlState={}", step, tenantId,
                ex.getClass().getName(), sqlState(ex));
    }

    private static String sqlState(Throwable error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof SQLException) {
                return ((SQLException) cause).getSQLState();
            }
        }
        return null;
    }
}
