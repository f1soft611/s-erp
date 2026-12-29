package egovframework.com.common.controller;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.com.common.service.ShareRateLimiter;
import egovframework.com.common.service.impl.CommonShortLinkServiceImpl;

class CommonShortLinkPublicApiControllerTest {
    @Test
    void classificationReturnsOnlyScopeAndDisablesCaching() throws Exception {
        CommonShortLinkServiceImpl service = mock(CommonShortLinkServiceImpl.class);
        ShareRateLimiter limiter = mock(ShareRateLimiter.class);
        String code = "7~AAAAAAAAAAAAAAAAAAAAAA";
        egovframework.let.system.tenants.routing.TenantDbRoutes routes =
                mock(egovframework.let.system.tenants.routing.TenantDbRoutes.class);
        when(limiter.tryAcquire(anyString())).thenReturn(true);
        when(service.scopeOf(code)).thenReturn("INTERNAL");
        MockMvc mvc = MockMvcBuilders.standaloneSetup(
                new CommonShortLinkPublicApiController(service, limiter, new ResultVoHelper(), routes)).build();

        mvc.perform(get("/api/public/short-links/" + code))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.result.scope").value("INTERNAL"))
                .andExpect(jsonPath("$.result.contentId").doesNotExist());
        org.mockito.Mockito.verify(routes).openForToken(code);
    }
}
