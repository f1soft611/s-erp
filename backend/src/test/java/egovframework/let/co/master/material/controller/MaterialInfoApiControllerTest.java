package egovframework.let.co.master.material.controller;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.util.Collections;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.*;
import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.co.master.material.domain.model.*;
import egovframework.let.co.master.material.service.*;

class MaterialInfoApiControllerTest {
    private final MaterialInfoService materials = mock(MaterialInfoService.class);
    private final MaterialInfoBatchService batch = mock(MaterialInfoBatchService.class);
    private final MaterialImageService images = mock(MaterialImageService.class);
    private final MaterialPickerService picker = mock(MaterialPickerService.class);
    private MockMvc mvc;
    @BeforeEach void setup() {
        mvc = MockMvcBuilders.standaloneSetup(new MaterialInfoApiController(new ResultVoHelper(), batch, materials, images, picker))
                .setCustomArgumentResolvers(new HandlerMethodArgumentResolver() {
                    public boolean supportsParameter(MethodParameter p) {
                        return p.hasParameterAnnotation(AuthenticationPrincipal.class);
                    }
                    public Object resolveArgument(MethodParameter p, ModelAndViewContainer c, NativeWebRequest r,
                            org.springframework.web.bind.support.WebDataBinderFactory b) {
                        return ((UsernamePasswordAuthenticationToken) r.getUserPrincipal()).getPrincipal();
                    }
                }).build();
    }
    private UsernamePasswordAuthenticationToken user(String role) {
        LoginVO user = new LoginVO();
        user.setTenantId(9L);
        user.setUniqId("00101");
        user.setRoleCode(role);
        return new UsernamePasswordAuthenticationToken(user, null, Collections.emptyList());
    }
    @Test void listUsesPrincipalTenantNotQueryTenant() throws Exception {
        when(materials.listMaterials(eq(9L), any())).thenReturn(Collections.emptyList());
        mvc.perform(get("/api/v1/co/master/materials").param("tenantId", "888")
                .param("keyword", "Sample").principal(user("TENANT_USER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.result.resultList").isArray());
        verify(materials).listMaterials(eq(9L), argThat(c -> "Sample".equals(c.getKeyword())));
    }
    @Test void pickerNeedsNoWritePermissionAndUsesPrincipalTenant() throws Exception {
        MaterialPickerVO row = new MaterialPickerVO();
        row.setMaterialId(5L);
        when(picker.listPickerMaterials(eq(9L), any())).thenReturn(Collections.singletonList(row));
        mvc.perform(get("/api/v1/co/master/materials/picker").param("tenantId", "888").param("keyword", "Sample")
                .param("customerId", "12").param("tradeType", "매입").param("materialTypeCodes", "RAW,SUB")
                .param("includeAll", "true").param("baseDate", "2026-12-02").principal(user("TENANT_USER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.result.resultList[0].materialId").value(5));
        verify(picker).listPickerMaterials(eq(9L), argThat(c -> "Sample".equals(c.getKeyword())
                && "12".equals(c.getCustomerId()) && "매입".equals(c.getTradeType()) && c.isIncludeAll()
                && "RAW,SUB".equals(c.getMaterialTypeCodes()) && "2026-12-02".equals(c.getBaseDate())));
    }
    @Test void pickerCanIncludeParentsAsContextWithoutChangingTheProductAccountFilter() throws Exception {
        MaterialPickerVO context = new MaterialPickerVO();
        context.setMaterialId(7L);
        context.setMaterialTypeCode("PRODUCT");
        context.setRelatedOnly("Y");
        context.setParentContextOnly(true);
        when(picker.listPickerMaterials(eq(9L), any())).thenReturn(Collections.singletonList(context));
        mvc.perform(get("/api/v1/co/master/materials/picker").param("materialTypeCodes", "PRODUCT")
                .param("includeParentContext", "true").principal(user("TENANT_USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result.resultList[0].parentContextOnly").value(true))
                .andExpect(jsonPath("$.result.resultList[0].relatedOnly").value("Y"))
                .andExpect(jsonPath("$.result.resultList[0].materialTypeCode").value("PRODUCT"));
        verify(picker).listPickerMaterials(eq(9L), argThat(c -> c.isIncludeParentContext()
                && "PRODUCT".equals(c.getMaterialTypeCodes())));
    }
    @Test void pickerValidationErrorIsBadRequest() throws Exception {
        when(picker.listPickerMaterials(eq(9L), any())).thenThrow(new IllegalArgumentException("거래구분은 매입 또는 매출이어야 합니다."));
        mvc.perform(get("/api/v1/co/master/materials/picker").param("tradeType", "X").principal(user("TENANT_USER")))
                .andExpect(status().isBadRequest());
    }
    @Test void optionsUsePrincipalTenant() throws Exception {
        when(materials.listOptions(9L)).thenReturn(Collections.emptyList());
        mvc.perform(get("/api/v1/co/master/materials/options").principal(user("TENANT_USER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.result.resultList").isArray());
    }
    @Test void batchUsesStringActorAndRejectsNonAdmin() throws Exception {
        mvc.perform(post("/api/v1/co/master/materials/save-batch").contentType(MediaType.APPLICATION_JSON)
                .content("{}").principal(user("TENANT_USER"))).andExpect(status().isForbidden());
        verifyNoInteractions(batch);
        when(batch.saveBatch(eq(9L), eq("00101"), any())).thenReturn(new MaterialInfoBatchSaveResultVO());
        mvc.perform(post("/api/v1/co/master/materials/save-batch").contentType(MediaType.APPLICATION_JSON)
                .content("{\"materials\":{\"insertedRows\":[]}}").principal(user("TENANT_ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.result.item.materials").isArray());
    }
    @Test void validationReturnsExplicitBadRequest() throws Exception {
        when(materials.createMaterial(eq(9L), eq("00101"), any()))
                .thenThrow(new IllegalArgumentException("품목명은 필수입니다."));
        mvc.perform(post("/api/v1/co/master/materials").contentType(MediaType.APPLICATION_JSON)
                .content("{}").principal(user("TENANT_ADMIN")))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.resultMessage").value("품목명은 필수입니다."));
    }
    @Test void rejectsFractionalIntegerJsonWithoutCallingService() throws Exception {
        mvc.perform(post("/api/v1/co/master/materials").contentType(MediaType.APPLICATION_JSON)
                .content("{\"materialWeight\":\"abc\"}").principal(user("TENANT_ADMIN")))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/v1/co/master/materials").contentType(MediaType.APPLICATION_JSON)
                .content("{\"expiryedCount\":1.5}").principal(user("TENANT_ADMIN")))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(materials);
    }
    @Test void imageListUsesPrincipalTenantAndAllowsNonAdmin() throws Exception {
        MaterialImageVO image = new MaterialImageVO();
        image.setImageId(5L);
        image.setFileName("a.png");
        when(images.listImages(9L, 7L)).thenReturn(Collections.singletonList(image));
        mvc.perform(get("/api/v1/co/master/materials/7/images").param("tenantId", "888").principal(user("TENANT_USER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.result.resultList[0].imageId").value(5))
                .andExpect(jsonPath("$.result.resultList[0].fileName").value("a.png"))
                .andExpect(jsonPath("$.result.resultList[0].imageData").doesNotExist());
    }
    @Test void imageContentSendsStoredTypeInlineNosniffAndPrivateCache() throws Exception {
        MaterialImageContentVO content = new MaterialImageContentVO();
        content.setFileName("사진.png");
        content.setContentType("image/png");
        content.setImageData(new byte[] {1, 2, 3});
        when(images.getImageContent(9L, 7L, 5L)).thenReturn(content);
        mvc.perform(get("/api/v1/co/master/materials/7/images/5/content").principal(user("TENANT_USER")))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/png"))
                .andExpect(content().bytes(new byte[] {1, 2, 3}))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.allOf(
                        org.hamcrest.Matchers.containsString("private"), org.hamcrest.Matchers.containsString("max-age=300"))))
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.startsWith("inline")));
    }
    @Test void imageContentMissingReturnsNotFound() throws Exception {
        when(images.getImageContent(9L, 7L, 5L))
                .thenThrow(new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.NOT_FOUND, "이미지를 찾을 수 없습니다."));
        mvc.perform(get("/api/v1/co/master/materials/7/images/5/content").principal(user("TENANT_USER")))
                .andExpect(status().isNotFound());
    }
    @Test void imageUploadRequiresAdminAndReturnsCreated() throws Exception {
        org.springframework.mock.web.MockMultipartFile file = new org.springframework.mock.web.MockMultipartFile(
                "file", "a.png", "image/png", new byte[] {1});
        mvc.perform(multipart("/api/v1/co/master/materials/7/images").file(file).principal(user("TENANT_USER")))
                .andExpect(status().isForbidden());
        verifyNoInteractions(images);
        MaterialImageVO created = new MaterialImageVO();
        created.setImageId(5L);
        when(images.addImage(eq(9L), eq("00101"), eq(7L), any())).thenReturn(created);
        mvc.perform(multipart("/api/v1/co/master/materials/7/images").file(file).principal(user("TENANT_ADMIN")))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.result.item.imageId").value(5));
    }
    @Test void imageUploadValidationReturnsBadRequestMessage() throws Exception {
        when(images.addImage(eq(9L), eq("00101"), eq(7L), any()))
                .thenThrow(new IllegalArgumentException("이미지 파일을 선택해 주세요."));
        mvc.perform(multipart("/api/v1/co/master/materials/7/images").principal(user("TENANT_ADMIN")))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.resultMessage").value("이미지 파일을 선택해 주세요."));
    }
    @Test void imageDeleteRequiresAdminAndReturnsImageId() throws Exception {
        mvc.perform(delete("/api/v1/co/master/materials/7/images/5").principal(user("TENANT_USER")))
                .andExpect(status().isForbidden());
        verifyNoInteractions(images);
        mvc.perform(delete("/api/v1/co/master/materials/7/images/5").principal(user("TENANT_ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.result.item.imageId").value(5));
        verify(images).deleteImage(9L, "00101", 7L, 5L);
    }
}
