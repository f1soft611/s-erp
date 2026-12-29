package egovframework.let.system.tenants.domain.repository;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.mybatis.spring.SqlSessionTemplate;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Repository;

import egovframework.let.system.tenants.domain.model.SystemTenantDbVO;

/**
 * 테넌트 DB 정보 조회. 이 목록은 중앙 DB에만 있으므로 항상 중앙 세션을 쓴다
 * (EgovAbstractMapper 는 기본 DB 세션에 묶여 상속하지 않는다).
 */
@Repository("systemTenantDbDAO")
public class SystemTenantDbDAO {

    private final SqlSessionTemplate centralSql;

    public SystemTenantDbDAO(@Qualifier("egovCentralSqlSessionTemplate") SqlSessionTemplate centralSql) {
        this.centralSql = centralSql;
    }

    public List<SystemTenantDbVO> selectTenantDbList() {
        return centralSql.selectList("SystemTenantDbDAO.selectTenantDbList");
    }

    public SystemTenantDbVO selectTenantDb(Long tenantId) {
        return centralSql.selectOne("SystemTenantDbDAO.selectTenantDb", tenantId);
    }

    public SystemTenantDbVO selectTenantDbByCode(String tenantCode) {
        return centralSql.selectOne("SystemTenantDbDAO.selectTenantDbByCode", tenantCode);
    }

    /** 중앙 tb_tenant 시퀀스에서 발급한다. 테넌트 DB마다 tenant_id 가 겹치지 않게 한다. */
    public Long nextTenantId() {
        return centralSql.selectOne("SystemTenantDbDAO.nextTenantId");
    }

    public void insertTenantDb(Long tenantId, String runId, String tenantCode, String tenantName, String dbName, String payload,
            Long actorId) {
        Map<String, Object> params = params(tenantId, runId);
        params.put("tenantCode", tenantCode);
        params.put("tenantName", tenantName);
        params.put("dbName", dbName);
        params.put("payload", payload);
        params.put("actorId", actorId);
        centralSql.insert("SystemTenantDbDAO.insertTenantDb", params);
    }

    /** 실패했거나 10분 넘게 멈춘 건을 실행 중으로 바꾼다. 1이면 이 요청이 실행한다. */
    public int claimForRun(Long tenantId, String runId, Long actorId) {
        Map<String, Object> params = params(tenantId, runId);
        params.put("actorId", actorId);
        return centralSql.update("SystemTenantDbDAO.claimForRun", params);
    }

    /** 아래 갱신은 그 실행이 아직 주인일 때만 1건이다. */
    public int updateInput(Long tenantId, String runId, String tenantName, String payload) {
        Map<String, Object> params = params(tenantId, runId);
        params.put("tenantName", tenantName);
        params.put("payload", payload);
        return centralSql.update("SystemTenantDbDAO.updateInput", params);
    }

    public int touch(Long tenantId, String runId) {
        return centralSql.update("SystemTenantDbDAO.touch", params(tenantId, runId));
    }

    public void markDbCreated(Long tenantId) {
        centralSql.update("SystemTenantDbDAO.markDbCreated", tenantId);
    }

    public int markFailed(Long tenantId, String runId, String step) {
        Map<String, Object> params = params(tenantId, runId);
        params.put("step", step);
        return centralSql.update("SystemTenantDbDAO.markFailed", params);
    }

    public int markNormal(Long tenantId, String runId, String appliedVersion) {
        Map<String, Object> params = params(tenantId, runId);
        params.put("appliedVersion", appliedVersion);
        return centralSql.update("SystemTenantDbDAO.markNormal", params);
    }

    public void updateAppliedVersion(Long tenantId, String appliedVersion) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("appliedVersion", appliedVersion);
        centralSql.update("SystemTenantDbDAO.updateAppliedVersion", params);
    }

    private static Map<String, Object> params(Long tenantId, String runId) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("runId", runId);
        return params;
    }
}
