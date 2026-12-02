package egovframework.let.co.master.material.service.impl;

import java.io.IOException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import egovframework.let.co.master.material.domain.model.MaterialImageContentVO;
import egovframework.let.co.master.material.domain.model.MaterialImageHistoryVO;
import egovframework.let.co.master.material.domain.model.MaterialImageVO;
import egovframework.let.co.master.material.domain.repository.MaterialImageDAO;
import egovframework.let.co.master.material.service.MaterialImageService;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

@Service("materialImageService")
public class MaterialImageServiceImpl extends EgovAbstractServiceImpl implements MaterialImageService {
    static final int MAX_IMAGES = 5;
    static final int MAX_BYTES = 3 * 1024 * 1024;
    static final int MAX_FILE_NAME = 200;
    private static final String PNG = "image/png";
    private static final String JPEG = "image/jpeg";
    private static final String WEBP = "image/webp";

    private final MaterialImageDAO dao;
    private final SystemChangeHistoryService changeHistory;

    public MaterialImageServiceImpl(MaterialImageDAO dao, SystemChangeHistoryService changeHistory) {
        this.dao = dao;
        this.changeHistory = changeHistory;
    }

    @Override
    public List<MaterialImageVO> listImages(Long tenantId, Long materialId) throws Exception {
        Map<String, Object> params = params(tenantId, materialId);
        requireMaterial(dao.selectMaterialCode(params));
        return dao.selectImages(params);
    }

    @Override
    public MaterialImageContentVO getImageContent(Long tenantId, Long materialId, Long imageId) throws Exception {
        Map<String, Object> params = params(tenantId, materialId);
        params.put("imageId", requireId(imageId, "이미지"));
        MaterialImageContentVO content = dao.selectImageContent(params);
        if (content == null || content.getImageData() == null) throw imageNotFound();
        return content;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public MaterialImageVO addImage(Long tenantId, String actor, Long materialId, MultipartFile file) throws Exception {
        String contentType = validateFile(file);
        byte[] data = readBytes(file);
        contentType = detectType(data, contentType);
        Map<String, Object> params = params(tenantId, materialId);
        String materialCode = requireMaterial(dao.selectMaterialCodeForUpdate(params));
        List<MaterialImageVO> before = dao.selectImages(params);
        if (before.size() >= MAX_IMAGES) {
            throw new IllegalArgumentException("품목당 이미지는 최대 " + MAX_IMAGES + "장까지 등록할 수 있습니다.");
        }
        Integer maxSeq = dao.selectMaxSortSeq(params);
        int sortSeq = (maxSeq == null ? 0 : maxSeq) + 1;
        String fileName = normalizeFileName(file.getOriginalFilename());
        params.put("fileName", fileName);
        params.put("contentType", contentType);
        params.put("fileSize", data.length);
        params.put("sortSeq", sortSeq);
        params.put("imageData", data);
        params.put("actor", actor);
        Long imageId = dao.insertImage(params);
        if (imageId == null) throw new IllegalStateException("품목 이미지 등록 결과를 확인할 수 없습니다.");
        MaterialImageVO created = new MaterialImageVO();
        created.setImageId(imageId);
        created.setMaterialId(materialId);
        created.setFileName(fileName);
        created.setContentType(contentType);
        created.setFileSize(data.length);
        created.setSortSeq(sortSeq);
        List<MaterialImageVO> after = new ArrayList<MaterialImageVO>(before);
        after.add(created);
        recordHistory(tenantId, actor, materialId, materialCode, before, after);
        return created;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void deleteImage(Long tenantId, String actor, Long materialId, Long imageId) throws Exception {
        Map<String, Object> params = params(tenantId, materialId);
        params.put("imageId", requireId(imageId, "이미지"));
        String materialCode = requireMaterial(dao.selectMaterialCodeForUpdate(params));
        Map<String, Object> listParams = params(tenantId, materialId);
        List<MaterialImageVO> before = dao.selectImages(listParams);
        List<MaterialImageVO> after = new ArrayList<MaterialImageVO>();
        boolean found = false;
        for (MaterialImageVO image : before) {
            if (imageId.equals(image.getImageId())) found = true;
            else after.add(image);
        }
        if (!found || dao.deleteImage(params) == 0) throw imageNotFound();
        recordHistory(tenantId, actor, materialId, materialCode, before, after);
    }

    private void recordHistory(Long tenantId, String actor, Long materialId, String materialCode,
            List<MaterialImageVO> before, List<MaterialImageVO> after) {
        changeHistory.recordUpdate(ChangeDoc.MATERIAL, tenantId, historyUser(tenantId, actor), materialId,
                materialCode, snapshot(before), snapshot(after));
    }

    private static MaterialImageHistoryVO snapshot(List<MaterialImageVO> images) {
        MaterialImageHistoryVO snapshot = new MaterialImageHistoryVO();
        StringBuilder names = new StringBuilder();
        for (MaterialImageVO image : images) {
            if (names.length() > 0) names.append(", ");
            names.append(image.getFileName());
        }
        snapshot.setImageNames(names.toString());
        snapshot.setImageCount(images.size());
        return snapshot;
    }

    /** 변경 이력의 변경자는 로그인 코드다. 찾지 못하거나 예외면 actor 를 그대로 쓴다(숫자 비교 SQL만 사용). */
    private String historyUser(Long tenantId, String actor) {
        try {
            Map<String, Object> params = new HashMap<String, Object>();
            params.put("tenantId", tenantId);
            params.put("userId", Long.valueOf(actor));
            String loginCode = dao.selectLoginCodeByUserId(params);
            return StringUtils.hasText(loginCode) ? loginCode : actor;
        } catch (Exception ex) {
            return actor;
        }
    }

    /** 파일 존재·크기·선언된 형식을 확인하고 정규화한 선언 형식을 돌려준다. */
    private static String validateFile(MultipartFile file) {
        if (file == null || file.isEmpty()) throw new IllegalArgumentException("이미지 파일을 선택해 주세요.");
        if (file.getSize() > MAX_BYTES) throw new IllegalArgumentException("이미지는 3MB 이하만 등록할 수 있습니다.");
        String declared = file.getContentType();
        if (declared != null) {
            int semicolon = declared.indexOf(';');
            declared = (semicolon >= 0 ? declared.substring(0, semicolon) : declared).trim().toLowerCase(Locale.ROOT);
        }
        if (!PNG.equals(declared) && !JPEG.equals(declared) && !WEBP.equals(declared)) throw badType();
        return declared;
    }

    private static byte[] readBytes(MultipartFile file) throws IOException {
        byte[] data = file.getBytes();
        if (data.length == 0) throw new IllegalArgumentException("이미지 파일을 선택해 주세요.");
        if (data.length > MAX_BYTES) throw new IllegalArgumentException("이미지는 3MB 이하만 등록할 수 있습니다.");
        return data;
    }

    /** 내용의 시그니처로 형식을 판별한다. 알 수 없거나 선언된 형식과 다르면 거부한다. */
    static String detectType(byte[] data, String declared) {
        String detected = null;
        if (data.length >= 8 && (data[0] & 0xFF) == 0x89 && data[1] == 'P' && data[2] == 'N' && data[3] == 'G'
                && data[4] == 0x0D && data[5] == 0x0A && data[6] == 0x1A && data[7] == 0x0A) {
            detected = PNG;
        } else if (data.length >= 3 && (data[0] & 0xFF) == 0xFF && (data[1] & 0xFF) == 0xD8 && (data[2] & 0xFF) == 0xFF) {
            detected = JPEG;
        } else if (data.length >= 12 && data[0] == 'R' && data[1] == 'I' && data[2] == 'F' && data[3] == 'F'
                && data[8] == 'W' && data[9] == 'E' && data[10] == 'B' && data[11] == 'P') {
            detected = WEBP;
        }
        if (detected == null || !detected.equals(declared)) throw badType();
        return detected;
    }

    static String normalizeFileName(String original) {
        String name = original == null ? "" : original;
        int slash = Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\'));
        if (slash >= 0) name = name.substring(slash + 1);
        StringBuilder cleaned = new StringBuilder();
        for (int i = 0; i < name.length(); i++) {
            char ch = name.charAt(i);
            if (!Character.isISOControl(ch)) cleaned.append(ch);
        }
        name = cleaned.toString().trim();
        if (name.isEmpty()) return "image";
        if (name.codePointCount(0, name.length()) > MAX_FILE_NAME) {
            name = name.substring(0, name.offsetByCodePoints(0, MAX_FILE_NAME));
        }
        return name;
    }

    private static IllegalArgumentException badType() {
        return new IllegalArgumentException("PNG, JPEG, WEBP 형식의 이미지만 등록할 수 있습니다.");
    }

    private Map<String, Object> params(Long tenantId, Long materialId) {
        if (tenantId == null || tenantId <= 0) throw new IllegalArgumentException("테넌트 정보가 필요합니다.");
        Map<String, Object> params = new HashMap<String, Object>();
        params.put("tenantId", tenantId);
        params.put("materialId", requireId(materialId, "품목"));
        return params;
    }

    private static Long requireId(Long id, String label) {
        if (id == null || id <= 0) throw new IllegalArgumentException("올바른 " + label + " ID가 필요합니다.");
        return id;
    }

    private String requireMaterial(String materialCode) {
        if (materialCode == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "품목을 찾을 수 없습니다.");
        return materialCode;
    }

    private ResponseStatusException imageNotFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "이미지를 찾을 수 없습니다.");
    }
}
