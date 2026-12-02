package egovframework.let.co.master.material.controller;

import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import egovframework.com.cmm.LoginVO;
import egovframework.com.cmm.ResponseCode;
import egovframework.com.cmm.service.ResultVO;
import egovframework.com.cmm.util.EgovAccessControlHelper;
import egovframework.com.cmm.util.ResultVoHelper;
import egovframework.let.co.master.material.domain.model.MaterialImageContentVO;
import egovframework.let.co.master.material.domain.model.MaterialInfoSaveRequestVO;
import egovframework.let.co.master.material.domain.model.MaterialInfoSearchCondition;
import egovframework.let.co.master.material.domain.model.MaterialPickerSearchCondition;
import egovframework.let.co.master.material.domain.model.MaterialInfoBatchSaveRequestVO;
import egovframework.let.co.master.material.service.MaterialImageService;
import egovframework.let.co.master.material.service.MaterialPickerService;
import egovframework.let.co.master.material.service.MaterialInfoService;
import egovframework.let.co.master.material.service.MaterialInfoBatchService;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/co/master/materials")
@Tag(name = "MaterialInfoApiController", description = "품목 관리")
public class MaterialInfoApiController {
    private final ResultVoHelper resultVoHelper;
    private final MaterialInfoBatchService batchService;
    private final MaterialInfoService service;
    private final MaterialImageService imageService;
    private final MaterialPickerService pickerService;

    @GetMapping
    public ResultVO listMaterials(@ModelAttribute MaterialInfoSearchCondition condition,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        return result("resultList", service.listMaterials(tenant(user), condition));
    }

    /** 품목 도움창 목록: 사용 중 품목만, 메뉴 권한 없이 로그인 사용자 누구나 호출할 수 있다. */
    @GetMapping("/picker")
    public ResultVO listPickerMaterials(@ModelAttribute MaterialPickerSearchCondition condition,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        return result("resultList", pickerService.listPickerMaterials(tenant(user), condition));
    }

    @GetMapping("/options")
    public ResultVO listOptions(@Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        return result("resultList", service.listOptions(tenant(user)));
    }

    @PostMapping
    public ResponseEntity<ResultVO> createMaterial(@RequestBody MaterialInfoSaveRequestVO payload,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAdmin(user);
        return ResponseEntity.status(HttpStatus.CREATED).body(result("item",
                service.createMaterial(tenant(user), actor(user), payload)));
    }

    @PutMapping("/{materialId}")
    public ResponseEntity<ResultVO> updateMaterial(@PathVariable Long materialId,
            @RequestBody MaterialInfoSaveRequestVO payload,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAdmin(user);
        return ResponseEntity.ok(result("item", service.updateMaterial(tenant(user), actor(user), materialId, payload)));
    }

    @PostMapping("/save-batch")
    public ResponseEntity<ResultVO> saveBatch(@RequestBody MaterialInfoBatchSaveRequestVO payload,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAdmin(user);
        return ResponseEntity.ok(result("item", batchService.saveBatch(tenant(user), actor(user), payload)));
    }

    @GetMapping("/{materialId}/images")
    public ResultVO listImages(@PathVariable Long materialId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        return result("resultList", imageService.listImages(tenant(user), materialId));
    }

    @GetMapping("/{materialId}/images/{imageId}/content")
    public ResponseEntity<byte[]> imageContent(@PathVariable Long materialId, @PathVariable Long imageId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        MaterialImageContentVO content = imageService.getImageContent(tenant(user), materialId, imageId);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(content.getContentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.builder("inline")
                        .filename(content.getFileName(), StandardCharsets.UTF_8).build().toString())
                .header("X-Content-Type-Options", "nosniff")
                .cacheControl(CacheControl.maxAge(300, TimeUnit.SECONDS).cachePrivate())
                .body(content.getImageData());
    }

    @PostMapping(value = "/{materialId}/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ResultVO> addImage(@PathVariable Long materialId,
            @RequestParam(value = "file", required = false) MultipartFile file,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAdmin(user);
        return ResponseEntity.status(HttpStatus.CREATED).body(result("item",
                imageService.addImage(tenant(user), actor(user), materialId, file)));
    }

    @DeleteMapping("/{materialId}/images/{imageId}")
    public ResponseEntity<ResultVO> deleteImage(@PathVariable Long materialId, @PathVariable Long imageId,
            @Parameter(hidden = true) @AuthenticationPrincipal LoginVO user) throws Exception {
        requireAdmin(user);
        imageService.deleteImage(tenant(user), actor(user), materialId, imageId);
        Map<String, Object> item = new HashMap<>();
        item.put("imageId", imageId);
        return ResponseEntity.ok(result("item", item));
    }

    private ResultVO result(String key, Object value) {
        Map<String, Object> map = new HashMap<>();
        map.put(key, value);
        return resultVoHelper.buildFromMap(map, ResponseCode.SUCCESS);
    }

    private Long tenant(LoginVO user) {
        if (user == null || user.getTenantId() == null || user.getTenantId() <= 0) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 테넌트 정보를 확인할 수 없습니다.");
        }
        return user.getTenantId();
    }

    private String actor(LoginVO user) {
        String value = user.getUniqId();
        if (value == null || value.trim().isEmpty() || value.trim().length() > 10) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 사용자 정보를 확인할 수 없습니다.");
        }
        return value.trim();
    }

    private void requireAdmin(LoginVO user) {
        tenant(user);
        if (!EgovAccessControlHelper.isTenantAdmin(user)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, ResponseCode.AUTH_ERROR.getMessage());
        }
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ResultVO> handleInputError(IllegalArgumentException ex) {
        Map<String, Object> error = new HashMap<>();
        error.put("message", ex.getMessage());
        return ResponseEntity.badRequest().body(resultVoHelper.buildFromMap(error, ResponseCode.INPUT_CHECK_ERROR, ex.getMessage()));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ResultVO> handleMalformedRequest(HttpMessageNotReadableException ex) {
        return handleInputError(new IllegalArgumentException("품목 입력 형식과 정수 필드의 값·범위를 확인해 주세요.", ex));
    }
}
