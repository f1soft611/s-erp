package egovframework.let.co.master.workstandard.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Arrays;
import java.util.Collections;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.MethodParameter;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardAggregateVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardHeaderVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardProcessOptionVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardRequestVO;
import egovframework.let.co.master.workstandard.domain.model.WorkStandardSearchCondition;
import egovframework.let.co.master.workstandard.service.WorkStandardService;
import egovframework.let.system.protection.MenuPermissionGuard;

class WorkStandardControllerTest {
    private static final String API = "/api/v1/co/master/work-standard";
    private static final String MENU_PATH = "/co/work-standard/work-standard-recipe";

    private final WorkStandardService service = mock(WorkStandardService.class);
    private final MenuPermissionGuard permissionGuard = mock(MenuPermissionGuard.class);
    private MockMvc mvc;
    private LoginVO user;

    @BeforeEach
    void setUp() {
        user = new LoginVO();
        user.setTenantId(7L);
        user.setId("login-id");
        user.setUniqId("9");
        user.setRoleId(3L);
        user.setRoleCode("TENANT_USER");
        mvc = MockMvcBuilders.standaloneSetup(
                new WorkStandardController(new ResultVoHelper(), service, permissionGuard))
                .setCustomArgumentResolvers(new HandlerMethodArgumentResolver() {
                    @Override
                    public boolean supportsParameter(MethodParameter parameter) {
                        return parameter.hasParameterAnnotation(AuthenticationPrincipal.class);
                    }

                    @Override
                    public Object resolveArgument(MethodParameter parameter, ModelAndViewContainer container,
                            NativeWebRequest request,
                            org.springframework.web.bind.support.WebDataBinderFactory binder) {
                        return request.getUserPrincipal() == null ? null
                                : ((UsernamePasswordAuthenticationToken) request.getUserPrincipal()).getPrincipal();
                    }
                }).build();
    }

    @Test
    void listMapsAllFiltersAndRequiresReadPermission() throws Exception {
        when(service.listWorkStandards(eq(7L), any(WorkStandardSearchCondition.class)))
                .thenReturn(Collections.<WorkStandardHeaderVO>emptyList());

        mvc.perform(auth(get(API).param("keyword", "mix").param("changeType", "NEW")
                .param("itemKind", "group").param("periodFrom", "2026-12-01")
                .param("periodTo", "2026-12-31").param("latestOnly", "true").param("tenantId", "999")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.resultList").isArray());

        verify(permissionGuard).require(user, MENU_PATH, MenuPermissionGuard.Action.READ);
        verify(service).listWorkStandards(eq(7L), org.mockito.ArgumentMatchers.argThat(condition ->
                "mix".equals(condition.getKeyword())
                        && "NEW".equals(condition.getChangeType())
                        && "group".equals(condition.getItemKind())
                        && condition.getPeriodFrom().toString().equals("2026-12-01")
                        && condition.getPeriodTo().toString().equals("2026-12-31")
                        && Boolean.TRUE.equals(condition.getLatestOnly())
                        && condition.getTenantId() == null));
    }

    @Test
    void detailAndProcessOptionsUseReadPermissionAndReturnStandardEnvelope() throws Exception {
        WorkStandardAggregateVO aggregate = new WorkStandardAggregateVO();
        WorkStandardHeaderVO header = new WorkStandardHeaderVO();
        header.setWorkStandardId(21L);
        aggregate.setHeader(header);
        when(service.getWorkStandard(7L, 21L)).thenReturn(aggregate);
        WorkStandardProcessOptionVO option = new WorkStandardProcessOptionVO();
        option.setProcessMapId(10L);
        option.setDescription("원료를 균일하게 혼합합니다.");
        option.setInspection(Boolean.TRUE);
        option.setInactive(Boolean.FALSE);
        when(service.listProcessOptions(7L)).thenReturn(Collections.singletonList(option));

        mvc.perform(auth(get(API + "/21")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.item.header.workStandardId").value(21));
        mvc.perform(auth(get(API + "/process-options")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.resultList[0].processMapId").value(10))
                .andExpect(jsonPath("$.result.resultList[0].description").value("원료를 균일하게 혼합합니다."))
                .andExpect(jsonPath("$.result.resultList[0].inspection").value(true))
                .andExpect(jsonPath("$.result.resultList[0].inactive").value(false));

        verify(permissionGuard, org.mockito.Mockito.times(2))
                .require(user, MENU_PATH, MenuPermissionGuard.Action.READ);
        verify(service).getWorkStandard(7L, 21L);
        verify(service).listProcessOptions(7L);
    }

    @Test
    void semiFormulaUsesReadPermissionTenantAndMaterialIdAndReturnsRows() throws Exception {
        egovframework.let.co.master.workstandard.domain.model.WorkStandardFormulaVO row =
                new egovframework.let.co.master.workstandard.domain.model.WorkStandardFormulaVO();
        row.setFormulaDetailId(501L);
        row.setInputOrder("가");
        row.setMaterialId(8L);
        row.setMaterialName("원료");
        row.setContentPercent(new java.math.BigDecimal("12.5"));
        row.setBomType("SEMI");
        when(service.getLatestFormula(7L, 21L)).thenReturn(Collections.singletonList(row));

        mvc.perform(auth(get(API + "/semi-formula").param("materialId", "21")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.resultList[0].formulaDetailId").value(501))
                .andExpect(jsonPath("$.result.resultList[0].materialName").value("원료"))
                .andExpect(jsonPath("$.result.resultList[0].contentPercent").value(12.5))
                .andExpect(jsonPath("$.result.resultList[0].bomType").value("SEMI"));

        verify(permissionGuard).require(user, MENU_PATH, MenuPermissionGuard.Action.READ);
        verify(service).getLatestFormula(7L, 21L);
    }

    @Test
    void semiFormulaRejectsMissingOrInvalidMaterialIdWithBadRequest() throws Exception {
        when(service.getLatestFormula(7L, 0L)).thenThrow(new IllegalArgumentException("품목은 필수입니다."));

        mvc.perform(auth(get(API + "/semi-formula"))).andExpect(status().isBadRequest());
        mvc.perform(auth(get(API + "/semi-formula").param("materialId", "abc")))
                .andExpect(status().isBadRequest());
        mvc.perform(auth(get(API + "/semi-formula").param("materialId", "0")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createUsesPrincipalIdentityAndReturnsCreatedAggregate() throws Exception {
        WorkStandardAggregateVO aggregate = aggregate(21L);
        when(service.createWorkStandard(eq(7L), eq(9L), any(WorkStandardRequestVO.class)))
                .thenReturn(aggregate);

        mvc.perform(auth(post(API)).contentType(MediaType.APPLICATION_JSON).content(validPayload()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.result.item.header.workStandardId").value(21));

        verify(permissionGuard).require(user, MENU_PATH, MenuPermissionGuard.Action.CREATE);
        verify(service).createWorkStandard(eq(7L), eq(9L), org.mockito.ArgumentMatchers.argThat(request ->
                Long.valueOf(3L).equals(request.getMaterialId())
                        && "MGMT-21".equals(request.getManagementNo())
                        && request.getProcessRows().isEmpty()
                        && request.getFormulaRows().isEmpty()
                        && request.getSubMaterialRows().isEmpty()
                        && request.getSetProductRows().isEmpty()));
    }

    @Test
    void updateUsesPathIdAndUpdatePermission() throws Exception {
        when(service.updateWorkStandard(eq(7L), eq(9L), eq(21L), any(WorkStandardRequestVO.class)))
                .thenReturn(aggregate(21L));

        mvc.perform(auth(put(API + "/21")).contentType(MediaType.APPLICATION_JSON).content(validPayload()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.item.header.workStandardId").value(21));

        verify(permissionGuard).require(user, MENU_PATH, MenuPermissionGuard.Action.UPDATE);
        verify(service).updateWorkStandard(eq(7L), eq(9L), eq(21L), any(WorkStandardRequestVO.class));
    }

    @Test
    void updateReturnsConflictWhenProcessOrFormulaChangesRequireRevision() throws Exception {
        when(service.updateWorkStandard(eq(7L), eq(9L), eq(21L), any(WorkStandardRequestVO.class)))
                .thenThrow(new ResponseStatusException(HttpStatus.CONFLICT,
                        "공정절차 또는 배합비 변경은 버전 갱신으로 저장해 주세요."));

        mvc.perform(auth(put(API + "/21")).contentType(MediaType.APPLICATION_JSON).content(validPayload()))
                .andExpect(status().isConflict());

        verify(permissionGuard).require(user, MENU_PATH, MenuPermissionGuard.Action.UPDATE);
        verify(service).updateWorkStandard(eq(7L), eq(9L), eq(21L), any(WorkStandardRequestVO.class));
    }

    @Test
    void deleteUsesDeletePermissionAndReturnsDeletedId() throws Exception {
        mvc.perform(auth(delete(API + "/21")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.item.workStandardId").value(21));

        verify(permissionGuard).require(user, MENU_PATH, MenuPermissionGuard.Action.DELETE);
        verify(service).deleteWorkStandard(7L, 9L, 21L);
    }

    @Test
    void reviseUsesPathIdUpdatePermissionAndReturnsCreatedRevision() throws Exception {
        when(service.reviseWorkStandard(eq(7L), eq(9L), eq(21L), any(WorkStandardRequestVO.class)))
                .thenReturn(aggregate(22L));

        mvc.perform(auth(post(API + "/21/revisions")).contentType(MediaType.APPLICATION_JSON)
                .content(revisionPayload()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.result.item.header.workStandardId").value(22))
                .andExpect(jsonPath("$.result.item.changeTypeCodes[0]").value("PROCESS_CHANGE"))
                .andExpect(jsonPath("$.result.item.changeTypeCodes[1]").value("FORMULA_CHANGE"))
                .andExpect(jsonPath("$.result.item.header.changeTypeCodes[0]").value("PROCESS_CHANGE"))
                .andExpect(jsonPath("$.result.item.header.changeTypeCode").value("FORMULA_CHANGE"));

        verify(permissionGuard).require(user, MENU_PATH, MenuPermissionGuard.Action.UPDATE);
        verify(service).reviseWorkStandard(eq(7L), eq(9L), eq(21L), org.mockito.ArgumentMatchers.argThat(request ->
                "FORMULA_CHANGE".equals(request.getChangeType())
                        && "배합비 조정".equals(request.getChangeReason())
                        && "MGMT-22".equals(request.getManagementNo())
                        && request.getExpectedUpdatedAt() != null
                        && Arrays.asList("PROCESS_CHANGE", "FORMULA_CHANGE").equals(request.getChangeTypeCodes())));
    }

    @Test
    void reviseMapsConflictAndInputErrorsToStatusCodes() throws Exception {
        when(service.reviseWorkStandard(eq(7L), eq(9L), eq(21L), any(WorkStandardRequestVO.class)))
                .thenThrow(new ResponseStatusException(HttpStatus.CONFLICT, "stale"))
                .thenThrow(new IllegalArgumentException("버전 갱신에는 신규등록 변경구분을 사용할 수 없습니다."))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "missing"));

        mvc.perform(auth(post(API + "/21/revisions")).contentType(MediaType.APPLICATION_JSON)
                .content(revisionPayload()))
                .andExpect(status().isConflict());
        mvc.perform(auth(post(API + "/21/revisions")).contentType(MediaType.APPLICATION_JSON)
                .content(revisionPayload()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.result.message").value("버전 갱신에는 신규등록 변경구분을 사용할 수 없습니다."));
        mvc.perform(auth(post(API + "/21/revisions")).contentType(MediaType.APPLICATION_JSON)
                .content(revisionPayload()))
                .andExpect(status().isNotFound());
    }

    @Test
    void reviseForbiddenStopsBeforeServiceInvocation() throws Exception {
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN))
                .when(permissionGuard).require(eq(user), eq(MENU_PATH), eq(MenuPermissionGuard.Action.UPDATE));

        mvc.perform(auth(post(API + "/21/revisions")).contentType(MediaType.APPLICATION_JSON)
                .content(revisionPayload()))
                .andExpect(status().isForbidden());

        verifyNoInteractions(service);
    }

    private String revisionPayload() {
        return "{\"materialId\":3,\"changeType\":\"FORMULA_CHANGE\",\"managementNo\":\"MGMT-22\","
                + "\"changeReason\":\"배합비 조정\",\"expectedUpdatedAt\":\"2026-12-04T10:15:00\","
                + "\"changeTypeCodes\":[\"PROCESS_CHANGE\",\"FORMULA_CHANGE\"],"
                + "\"applyStartDt\":\"2027-01-01\",\"processRows\":[],\"formulaRows\":[],"
                + "\"subMaterialRows\":[],\"setProductRows\":[]}";
    }

    @Test
    void forbiddenPermissionStopsBeforeServiceInvocation() throws Exception {
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN))
                .when(permissionGuard).require(eq(user), eq(MENU_PATH), eq(MenuPermissionGuard.Action.CREATE));

        mvc.perform(auth(post(API)).contentType(MediaType.APPLICATION_JSON).content(validPayload()))
                .andExpect(status().isForbidden());

        verifyNoInteractions(service);
    }

    private org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder auth(
            org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder request) {
        return request.principal(new UsernamePasswordAuthenticationToken(user, null, Collections.emptyList()));
    }

    private WorkStandardAggregateVO aggregate(Long id) {
        WorkStandardHeaderVO header = new WorkStandardHeaderVO();
        header.setWorkStandardId(id);
        header.setChangeTypeCode("FORMULA_CHANGE");
        header.setChangeTypeCodes(Arrays.asList("PROCESS_CHANGE", "FORMULA_CHANGE"));
        WorkStandardAggregateVO aggregate = new WorkStandardAggregateVO();
        aggregate.setHeader(header);
        aggregate.setChangeTypeCodes(Arrays.asList("PROCESS_CHANGE", "FORMULA_CHANGE"));
        return aggregate;
    }

    private String validPayload() {
        return "{\"materialId\":3,\"changeType\":\"NEW\",\"managementNo\":\"MGMT-21\","
                + "\"applyStartDt\":\"2026-12-01\",\"processRows\":[],\"formulaRows\":[],"
                + "\"subMaterialRows\":[],\"setProductRows\":[]}";
    }
}
