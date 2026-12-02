package egovframework.com.common.controller;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.com.common.service.impl.CommonShortLinkServiceImpl;

class CommonShortLinkApiControllerTest {
    private CommonShortLinkServiceImpl service;
    private LoginVO user;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        service = mock(CommonShortLinkServiceImpl.class);
        user = new LoginVO();
        user.setTenantId(7L);
        user.setId("test-user");
        mvc = MockMvcBuilders.standaloneSetup(new CommonShortLinkApiController(service, new ResultVoHelper()))
                .setCustomArgumentResolvers(new HandlerMethodArgumentResolver() {
                    public boolean supportsParameter(MethodParameter parameter) {
                        return parameter.getParameterType() == LoginVO.class;
                    }
                    public Object resolveArgument(MethodParameter parameter, ModelAndViewContainer container,
                            NativeWebRequest request, WebDataBinderFactory factory) {
                        return user;
                    }
                }).build();
    }

    @Test
    void issuesCodeAndResolvesFixedOrderDestination() throws Exception {
        String code = "AAAAAAAAAAAAAAAAAAAAAA";
        when(service.issueInternal(user, "SALES_ORDER", 42L)).thenReturn(code);
        java.util.Map<String, Object> details = new java.util.HashMap<String, Object>();
        details.put("destination", "/sales/order/status?salesOrderId=42");
        when(service.resolveInternalDetails(user, code)).thenReturn(details);

        mvc.perform(post("/api/v1/common/short-links").contentType(MediaType.APPLICATION_JSON)
                .content("{\"contentType\":\"SALES_ORDER\",\"contentId\":42}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.item.code").value(code));
        mvc.perform(get("/api/v1/common/short-links/" + code))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.item.destination").value("/sales/order/status?salesOrderId=42"));
    }
}
