package egovframework.let.system.tenants.service;

import java.io.IOException;
import java.sql.SQLException;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.env.Environment;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;

import egovframework.let.system.accounts.service.impl.AccountServiceImpl;
import egovframework.let.system.tenants.domain.model.SystemTenantDbVO;
import egovframework.let.system.tenants.domain.model.TenantCreateRequestVO;
import egovframework.let.system.tenants.domain.model.TenantDbDetailVO;
import egovframework.let.system.tenants.domain.model.TenantDbRunResultVO;
import egovframework.let.system.tenants.domain.repository.SystemTenantDbDAO;

/**
 * 테넌트 DB 생성·재시도.
 * <p>이름을 *Impl 로 두지 않는다: *Impl 은 업무 DB 트랜잭션이 자동으로 걸리는데, 여기서는 단계마다
 * 중앙 기록이 바로 남아야 하고 긴 작업 동안 업무 연결을 잡고 있으면 안 된다.</p>
 */
@Service
public class TenantDbCreationService {

    private static final Logger LOGGER = LoggerFactory.getLogger(TenantDbCreationService.class);
    private static final String PASSWORD_PROPERTY = "Globals.Tenant.PlatformAdminPassword";
    private static final String INSUFFICIENT_PRIVILEGE = "42501";
    private static final String TAKEN_OVER = "다른 요청이 이 생성을 이어받았습니다. 목록에서 상태를 확인해 주세요.";

    private final SystemTenantDbDAO dao;
    private final TenantDbProvisioner provisioner;
    private final Environment env;
    private final ObjectMapper json = new ObjectMapper()
            .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);

    public TenantDbCreationService(SystemTenantDbDAO dao, TenantDbProvisioner provisioner, Environment env) {
        this.dao = dao;
        this.provisioner = provisioner;
        this.env = env;
    }

    public TenantDbRunResultVO create(TenantCreateRequestVO input, Long actorId) throws Exception {
        TenantCreateRequestVO request = TenantCreateRequestValidator.validate(input);
        String platformPassword = platformPassword();
        Long tenantId = dao.nextTenantId();
        String runId = UUID.randomUUID().toString();
        try {
            dao.insertTenantDb(tenantId, runId, request.tenantCode(), request.getCompany().getCompanyName(),
                    request.dbName(), json.writeValueAsString(request), actorId);
        } catch (DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "이미 등록된 사업자번호입니다.");
        }
        return run(tenantId, runId, request, platformPassword, false);
    }

    public TenantDbRunResultVO retry(Long tenantId, TenantCreateRequestVO input, Long actorId) throws Exception {
        SystemTenantDbVO row = require(tenantId);
        TenantCreateRequestVO request = TenantCreateRequestValidator.validate(input);
        if (!request.tenantCode().equals(row.getTenantCode())) {
            throw new IllegalArgumentException("사업자등록번호는 바꿀 수 없습니다.");
        }
        String platformPassword = platformPassword();
        String runId = UUID.randomUUID().toString();
        if (dao.claimForRun(tenantId, runId, actorId) != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "이미 실행 중이거나 생성이 끝난 테넌트입니다.");
        }
        // 잠근 뒤 다시 읽어 DB를 만든 기록을 확인한다.
        boolean databaseCreated = require(tenantId).getDbCreatedAt() != null;
        dao.updateInput(tenantId, runId, request.getCompany().getCompanyName(), json.writeValueAsString(request));
        return run(tenantId, runId, request, platformPassword, databaseCreated);
    }

    public TenantDbDetailVO detail(Long tenantId) {
        SystemTenantDbVO row = require(tenantId);
        TenantDbDetailVO detail = new TenantDbDetailVO();
        detail.setTenantId(row.getTenantId());
        detail.setTenantCode(row.getTenantCode());
        detail.setTenantName(row.getTenantName());
        detail.setDbName(row.getDbName());
        detail.setDbStatus(row.getDbStatus());
        detail.setFailedStep(row.getFailedStep());
        if (row.getRegisterPayload() != null) {
            try {
                detail.setRequest(json.readValue(row.getRegisterPayload(), TenantCreateRequestVO.class));
            } catch (IOException ex) {
                throw new IllegalStateException("저장된 입력값을 읽을 수 없습니다.", ex);
            }
        }
        return detail;
    }

    /** 모든 단계는 다시 실행해도 결과가 같으므로 재시도도 처음부터 지나간다. */
    private TenantDbRunResultVO run(Long tenantId, String runId, TenantCreateRequestVO request, String platformPassword,
            boolean databaseCreated) {
        TenantDbRunResultVO result = new TenantDbRunResultVO();
        result.setTenantId(tenantId);
        String dbName = request.dbName();
        String step = "DATABASE";
        try {
            keepOwnership(tenantId, runId);
            provisioner.createDatabase(dbName, databaseCreated);
            if (!databaseCreated) {
                dao.markDbCreated(tenantId);
            }
            step = "SCHEMA";
            keepOwnership(tenantId, runId);
            provisioner.migrateSchema(dbName);
            step = "TENANT";
            keepOwnership(tenantId, runId);
            provisioner.upsertTenant(dbName, tenantId, request);
            step = "SEED";
            keepOwnership(tenantId, runId);
            provisioner.migrateSeed(dbName);
            step = "ADMIN";
            keepOwnership(tenantId, runId);
            String temporaryPassword = AccountServiceImpl.generateTemporaryPassword();
            provisioner.upsertAccounts(dbName, tenantId, platformPassword, request.getAdmin(), temporaryPassword);
            step = "DONE";
            if (dao.markNormal(tenantId, runId, provisioner.verify(dbName, tenantId)) != 1) {
                throw new TenantProvisionException(TAKEN_OVER);
            }
            result.setDbStatus("NORMAL");
            result.setLoginId(request.getAdmin().getLoginId());
            result.setTemporaryPassword(temporaryPassword);
        } catch (Exception ex) {
            String sqlState = sqlState(ex);
            // 오류 문구에는 접속 주소·계정이 섞일 수 있어 종류와 SQLState 만 남긴다.
            LOGGER.error("tenant database creation failed: tenantId={}, step={}, error={}, sqlState={}",
                    tenantId, step, ex.getClass().getName(), sqlState);
            dao.markFailed(tenantId, runId, step);
            result.setDbStatus("FAILED");
            result.setFailedStep(step);
            result.setMessage(failureMessage(ex, sqlState));
        }
        return result;
    }

    /** 단계마다 확인한다. 10분 넘게 멈춰 다른 요청이 이어받았으면 더 진행하지 않는다. */
    private void keepOwnership(Long tenantId, String runId) {
        if (dao.touch(tenantId, runId) != 1) {
            throw new TenantProvisionException(TAKEN_OVER);
        }
    }

    private static String failureMessage(Exception ex, String sqlState) {
        if (ex instanceof TenantProvisionException) {
            return ex.getMessage();
        }
        if (INSUFFICIENT_PRIVILEGE.equals(sqlState)) {
            return "DB 계정에 필요한 권한이 없습니다. CREATEDB 권한을 확인해 주세요.";
        }
        return "생성에 실패했습니다. 서버 로그의 단계와 오류 코드를 확인해 주세요."
                + (sqlState == null ? "" : " (SQLState " + sqlState + ")");
    }

    private static String sqlState(Throwable error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof SQLException && ((SQLException) cause).getSQLState() != null) {
                return ((SQLException) cause).getSQLState();
            }
        }
        return null;
    }

    private SystemTenantDbVO require(Long tenantId) {
        SystemTenantDbVO row = dao.selectTenantDb(tenantId);
        if (row == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "등록된 테넌트를 찾을 수 없습니다.");
        }
        return row;
    }

    private String platformPassword() {
        String password = env.getProperty(PASSWORD_PROPERTY);
        if (!StringUtils.hasText(password)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "플랫폼 관리자 초기 비밀번호가 서버에 설정되지 않아 생성할 수 없습니다.");
        }
        return password;
    }
}
