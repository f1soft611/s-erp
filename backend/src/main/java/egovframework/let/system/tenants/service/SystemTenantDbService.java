package egovframework.let.system.tenants.service;

import java.util.List;

import egovframework.let.system.tenants.domain.model.SystemTenantDbVO;

/** 테넌트별 DB 정보 서비스(플랫폼 전용). */
public interface SystemTenantDbService {

    List<SystemTenantDbVO> listTenantDbs() throws Exception;
}
