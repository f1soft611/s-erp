package egovframework.let.system.modules.service;

import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;

import egovframework.let.system.modules.domain.model.SystemModuleSaveRequestVO;
import egovframework.let.system.modules.domain.model.SystemModuleVO;
import egovframework.let.system.modules.domain.repository.SystemModuleDAO;
import egovframework.let.system.modules.service.impl.SystemModuleServiceImpl;

class SystemModuleServiceImplTest {

    @Test
    void updateModuleIncludesModuleCodeInUpdateParams() throws Exception {
        SystemModuleDAO systemModuleDAO = mock(SystemModuleDAO.class);
        SystemModuleServiceImpl service = new SystemModuleServiceImpl(systemModuleDAO);

        SystemModuleVO existing = new SystemModuleVO();
        existing.setModuleId(11L);
        existing.setTenantId(1L);
        existing.setModuleCode("OLD_CODE");
        existing.setModuleNm("기존모듈");

        when(systemModuleDAO.selectModuleById(anyMap())).thenReturn(existing);
        when(systemModuleDAO.selectModuleIdByCode(anyMap())).thenReturn(null);

        SystemModuleSaveRequestVO payload = new SystemModuleSaveRequestVO();
        payload.setModuleCode("NEW_CODE");
        payload.setModuleNm("새모듈");
        payload.setIconNm("Folder");
        payload.setModuleUrl("/new");
        payload.setSortOrder(3);
        payload.setUseAt("Y");

        service.updateModule(1L, 11L, payload);

        verify(systemModuleDAO).updateModule(argThat(params ->
                "NEW_CODE".equals(params.get("moduleCode"))
                        && "새모듈".equals(params.get("moduleNm"))
                        && 3 == ((Number) params.get("sortOrder")).intValue()));
    }

    private SystemModuleServiceImpl serviceWithEmptyCodeLookup(SystemModuleDAO dao) throws Exception {
        when(dao.selectModuleIdByCode(anyMap())).thenReturn(null);
        when(dao.insertModule(anyMap())).thenReturn(9L);
        SystemModuleVO saved = new SystemModuleVO();
        saved.setModuleId(9L);
        when(dao.selectModuleById(anyMap())).thenReturn(saved);
        return new SystemModuleServiceImpl(dao);
    }

    private SystemModuleSaveRequestVO payload(String platformOnlyAt) {
        SystemModuleSaveRequestVO payload = new SystemModuleSaveRequestVO();
        payload.setModuleCode("M1");
        payload.setModuleNm("모듈");
        payload.setPlatformOnlyAt(platformOnlyAt);
        return payload;
    }

    @Test
    void platformOnlyAtDefaultsToN() throws Exception {
        SystemModuleDAO dao = mock(SystemModuleDAO.class);
        SystemModuleServiceImpl service = serviceWithEmptyCodeLookup(dao);
        service.createModule(1L, payload(null));
        service.createModule(1L, payload(" "));
        verify(dao, org.mockito.Mockito.times(2))
                .insertModule(argThat(params -> "N".equals(params.get("platformOnlyAt"))));
        service.createModule(1L, payload("y"));
        verify(dao).insertModule(argThat(params -> "Y".equals(params.get("platformOnlyAt"))));
    }

    @Test
    void invalidPlatformOnlyAtRejected() throws Exception {
        SystemModuleDAO dao = mock(SystemModuleDAO.class);
        SystemModuleServiceImpl service = serviceWithEmptyCodeLookup(dao);
        org.junit.jupiter.api.Assertions.assertThrows(IllegalArgumentException.class,
                () -> service.createModule(1L, payload("X")));
        org.junit.jupiter.api.Assertions.assertThrows(IllegalArgumentException.class,
                () -> service.updateModule(1L, 9L, payload("YES")));
        verify(dao, org.mockito.Mockito.never()).insertModule(anyMap());
        verify(dao, org.mockito.Mockito.never()).updateModule(anyMap());
    }

    @Test
    void listModulesPassesExcludePlatformOnlyCondition() throws Exception {
        SystemModuleDAO dao = mock(SystemModuleDAO.class);
        SystemModuleServiceImpl service = new SystemModuleServiceImpl(dao);
        service.listModules(1L, true);
        service.listModules(1L, false);
        service.listModules(1L);
        verify(dao).selectModuleList(argThat(c -> c.isExcludePlatformOnly()));
        verify(dao, org.mockito.Mockito.times(2)).selectModuleList(argThat(c -> !c.isExcludePlatformOnly()));
    }

    @Test
    void updateWithBlankPlatformOnlyAtKeepsExistingValue() throws Exception {
        for (String value : new String[] { null, "", "  " }) {
            SystemModuleDAO dao = mock(SystemModuleDAO.class);
            SystemModuleVO existing = new SystemModuleVO();
            existing.setModuleId(9L);
            existing.setPlatformOnlyAt("Y");
            when(dao.selectModuleById(anyMap())).thenReturn(existing);
            when(dao.selectModuleIdByCode(anyMap())).thenReturn(null);
            new SystemModuleServiceImpl(dao).updateModule(1L, 9L, payload(value));
            verify(dao).updateModule(argThat(params -> "Y".equals(params.get("platformOnlyAt"))));
            verify(dao, org.mockito.Mockito.never())
                    .updateModule(argThat(params -> "N".equals(params.get("platformOnlyAt"))));
        }
    }

    @Test
    void updateWithExplicitNClearsPlatformOnly() throws Exception {
        SystemModuleDAO dao = mock(SystemModuleDAO.class);
        SystemModuleVO existing = new SystemModuleVO();
        existing.setPlatformOnlyAt("Y");
        when(dao.selectModuleById(anyMap())).thenReturn(existing);
        when(dao.selectModuleIdByCode(anyMap())).thenReturn(null);
        new SystemModuleServiceImpl(dao).updateModule(1L, 9L, payload("N"));
        verify(dao).updateModule(argThat(params -> "N".equals(params.get("platformOnlyAt"))));
    }
}
