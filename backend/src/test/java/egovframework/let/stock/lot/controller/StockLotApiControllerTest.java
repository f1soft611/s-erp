package egovframework.let.stock.lot.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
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

import egovframework.com.cmm.GlobalExceptionHandler;
import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.stock.lot.domain.model.StockAllocationVO;
import egovframework.let.stock.lot.domain.model.StockLotSuggestionVO;
import egovframework.let.stock.lot.service.StockLotService;

/** 재고 LOT 제안 API의 qtyScale 바인딩. 사양서 20261210_001 3.1절(C-2). */
class StockLotApiControllerTest {

    private static final String ROOT = "/api/v1/stock";

    private StockLotService service;
    private MockMvc mvc;
    private LoginVO user;

    @BeforeEach
    void setUp() {
        service = mock(StockLotService.class);
        user = new LoginVO();
        user.setTenantId(71L);
        user.setId("user01");
        mvc = MockMvcBuilders.standaloneSetup(new StockLotApiController(new ResultVoHelper(), service))
                .setCustomArgumentResolvers(loginUserResolver())
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    void suggestLots_bindsQtyScaleAndPassesToService() throws Exception {
        StockLotSuggestionVO suggestion = new StockLotSuggestionVO();
        StockAllocationVO row = new StockAllocationVO();
        row.setLotId(9L);
        row.setLocationCode("");
        row.setQty(new BigDecimal("10.12"));
        suggestion.setAllocations(Collections.singletonList(row));
        suggestion.setShortageQty(BigDecimal.ZERO);
        when(service.suggestLots(eq(71L), eq(101L), eq(5L), any(BigDecimal.class), isNull(), isNull(), eq(2)))
                .thenReturn(suggestion);

        mvc.perform(get(ROOT + "/lot-suggestions")
                        .param("materialId", "101")
                        .param("warehouseId", "5")
                        .param("qty", "10.12")
                        .param("qtyScale", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.item.allocations[0].lotId").value(9))
                .andExpect(jsonPath("$.result.item.allocations[0].qty").value(10.12));

        verify(service).suggestLots(eq(71L), eq(101L), eq(5L), eq(new BigDecimal("10.12")), isNull(), isNull(),
                eq(2));
    }

    @Test
    void suggestLots_withoutQtyScale_passesNull() throws Exception {
        when(service.suggestLots(eq(71L), eq(101L), eq(5L), any(BigDecimal.class), eq("SALES_DELIVERY"),
                eq(77L), isNull())).thenReturn(new StockLotSuggestionVO());

        mvc.perform(get(ROOT + "/lot-suggestions")
                        .param("materialId", "101")
                        .param("warehouseId", "5")
                        .param("qty", "3")
                        .param("excludeSourceType", "SALES_DELIVERY")
                        .param("excludeSourceId", "77"))
                .andExpect(status().isOk());

        verify(service).suggestLots(eq(71L), eq(101L), eq(5L), eq(new BigDecimal("3")), eq("SALES_DELIVERY"),
                eq(77L), isNull());
    }

    @Test
    void suggestLots_nonIntegerQtyScale_400() throws Exception {
        mvc.perform(get(ROOT + "/lot-suggestions")
                        .param("materialId", "101")
                        .param("warehouseId", "5")
                        .param("qty", "3")
                        .param("qtyScale", "1.5"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.resultCode").value("FAIL"))
                .andExpect(jsonPath("$.message").value("요청 파라미터 \"qtyScale\" 값의 형식이 올바르지 않습니다."));

        verifyNoInteractions(service);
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
