package egovframework.let.sales.calendar.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Collections;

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
import egovframework.let.sales.calendar.domain.model.SalesCalendarEventVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarItemStockVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarPlanDetailVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarResultVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarSearchVO;
import egovframework.let.sales.calendar.domain.model.SalesCalendarSummaryVO;
import egovframework.let.sales.calendar.service.SalesCalendarService;

class SalesCalendarApiControllerTest {
    private static final String ROOT = "/api/v1/sales/calendar";

    private SalesCalendarService service;
    private LoginVO user;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        service = mock(SalesCalendarService.class);
        user = new LoginVO();
        user.setTenantId(71L);
        user.setId("user01");
        mvc = build();
    }

    private MockMvc build() {
        return MockMvcBuilders.standaloneSetup(new SalesCalendarApiController(new ResultVoHelper(), service))
                .setCustomArgumentResolvers(loginUserResolver()).build();
    }

    @Test
    void eventsReturnEventsAndSummaryAndUsePrincipalTenant() throws Exception {
        SalesCalendarResultVO result = new SalesCalendarResultVO();
        SalesCalendarEventVO event = new SalesCalendarEventVO();
        event.setKind("PLAN");
        event.setEventId(1L);
        result.setEvents(Collections.singletonList(event));
        SalesCalendarSummaryVO summary = new SalesCalendarSummaryVO();
        summary.setTotalPlans(1);
        result.setSummary(summary);
        when(service.listEvents(eq(71L), eq("user01"), any(SalesCalendarSearchVO.class))).thenReturn(result);

        mvc.perform(get(ROOT + "/events").param("startDate", "2026-12-01").param("endDate", "2026-12-31")
                        .param("tenantId", "999"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.events[0].kind").value("PLAN"))
                .andExpect(jsonPath("$.result.summary.totalPlans").value(1));

        verify(service).listEvents(eq(71L), eq("user01"), any(SalesCalendarSearchVO.class));
    }

    @Test
    void unauthenticatedRequestIsRejectedWith401() throws Exception {
        user = null;
        mvc = build();

        mvc.perform(get(ROOT + "/events").param("startDate", "2026-12-01").param("endDate", "2026-12-31"))
                .andExpect(status().isUnauthorized());
        verifyNoInteractions(service);
    }

    @Test
    void itemStockReturnsItemForPrincipalTenant() throws Exception {
        SalesCalendarItemStockVO stock = new SalesCalendarItemStockVO();
        stock.setMaterialId(9L);
        stock.setOnhandQty(new java.math.BigDecimal("150.5"));
        when(service.getItemStock(71L, "user01", 9L)).thenReturn(stock);

        mvc.perform(get(ROOT + "/items/9/stock"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.item.materialId").value(9))
                .andExpect(jsonPath("$.result.item.onhandQty").value(150.5));
    }

    @Test
    void planDetailReturnsItem() throws Exception {
        SalesCalendarPlanDetailVO detail = new SalesCalendarPlanDetailVO();
        SalesCalendarEventVO event = new SalesCalendarEventVO();
        event.setEventId(5L);
        detail.setEvent(event);
        detail.setDeliveries(Collections.emptyList());
        when(service.getPlanDetail(71L, "user01", 5L)).thenReturn(detail);

        mvc.perform(get(ROOT + "/plans/5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.item.event.eventId").value(5));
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
