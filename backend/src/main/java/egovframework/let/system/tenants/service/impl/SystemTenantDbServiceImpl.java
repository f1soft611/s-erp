package egovframework.let.system.tenants.service.impl;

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

    @Override
    public List<SystemTenantDbVO> listTenantDbs() throws Exception {
        return systemTenantDbDAO.selectTenantDbList();
    }
}
