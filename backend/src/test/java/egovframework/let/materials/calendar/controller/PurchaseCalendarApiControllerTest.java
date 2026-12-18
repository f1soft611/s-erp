package egovframework.let.materials.calendar.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.MethodParameter;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarItemStockVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarOrderLineDetailVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarResultVO;
import egovframework.let.materials.calendar.domain.model.PurchaseCalendarSummaryVO;
import egovframework.let.materials.calendar.service.PurchaseCalendarService;

/** SalesCalendarApiControllerTest와 같은 방식: standalone MockMvc + LoginVO 인자 가로채기, DB 연결 없음. */
class PurchaseCalendarApiControllerTest {
    private PurchaseCalendarService service;
    private LoginVO user;

    @BeforeEach
    void setUp() {
        service = mock(PurchaseCalendarService.class);
        user = new LoginVO();
        user.setId("tester");
        user.setTenantId(71L);
    }

    private MockMvc mockMvc() {
        return MockMvcBuilders.standaloneSetup(new PurchaseCalendarApiController(new ResultVoHelper(), service))
                .setCustomArgumentResolvers(loginUserResolver())
                .build();
    }

    @Test
    void events는_서비스_결과를_그대로_반환한다() throws Exception {
        PurchaseCalendarResultVO resultVo = new PurchaseCalendarResultVO();
        resultVo.setEvents(new java.util.ArrayList<>());
        resultVo.setSummary(new PurchaseCalendarSummaryVO());
        when(service.listEvents(eq(71L), any())).thenReturn(resultVo);

        mockMvc().perform(get("/api/v1/materials/calendar/events")
                        .param("startDate", "2026-12-01").param("endDate", "2026-12-31"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.events").isArray());
    }

    @Test
    void 인증_안_된_요청은_401이고_서비스를_호출하지_않는다() throws Exception {
        user = null;

        mockMvc().perform(get("/api/v1/materials/calendar/events")
                        .param("startDate", "2026-12-01").param("endDate", "2026-12-31"))
                .andExpect(status().isUnauthorized());
        verifyNoInteractions(service);
    }

    @Test
    void order_lines_상세조회는_pathVariable을_그대로_서비스에_넘긴다() throws Exception {
        when(service.getOrderLineDetail(eq(71L), eq(42L)))
                .thenReturn(new PurchaseCalendarOrderLineDetailVO());

        mockMvc().perform(get("/api/v1/materials/calendar/order-lines/42"))
                .andExpect(status().isOk());
    }

    @Test
    void items_stock_조회는_materialId를_그대로_서비스에_넘긴다() throws Exception {
        when(service.getItemStock(eq(71L), eq(5L)))
                .thenReturn(new PurchaseCalendarItemStockVO());

        mockMvc().perform(get("/api/v1/materials/calendar/items/5/stock"))
                .andExpect(status().isOk());
    }

    private HandlerMethodArgumentResolver loginUserResolver() {
        return new HandlerMethodArgumentResolver() {
            @Override
            public boolean supportsParameter(MethodParameter parameter) {
                return parameter.getParameterType() == LoginVO.class;
            }

            @Override
            public Object resolveArgument(MethodParameter parameter, ModelAndViewContainer container,
                    NativeWebRequest request, WebDataBinderFactory factory) {
                return user;
            }
        };
    }
}
