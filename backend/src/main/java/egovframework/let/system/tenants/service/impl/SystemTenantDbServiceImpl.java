package egovframework.let.system.tenants.service.impl;

import egovframework.let.system.tenants.service.TenantMigrationFiles;
import java.util.List;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.stereotype.Service;

import egovframework.let.system.tenants.domain.model.SystemTenantDbVO;
import egovframework.let.system.tenants.domain.repository.SystemTenantDbDAO;
import egovframework.let.system.tenants.service.SystemTenantDbService;
import lombok.RequiredArgsConstructor;

@Service("systemTenantDbService")
@RequiredArgsConstructor
public class SystemTenantDbServiceImpl extends EgovAbstractServiceImpl implements SystemTenantDbService {

    private final SystemTenantDbDAO systemTenantDbDAO;
    private final TenantMigrationFiles tenantMigrationFiles;

    @Override
    public List<SystemTenantDbVO> listTenantDbs() throws Exception {
        List<SystemTenantDbVO> rows = systemTenantDbDAO.selectTenantDbList();
        for (SystemTenantDbVO row : rows) {
            if (!row.isCentral() && "NORMAL".equals(row.getDbStatus())) {
                row.setPendingCount(tenantMigrationFiles.pendingCount(row.getAppliedVersion()));
            }
        }
        return rows;
    }
}
