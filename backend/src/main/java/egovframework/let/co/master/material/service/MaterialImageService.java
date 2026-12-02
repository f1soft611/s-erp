package egovframework.let.co.master.material.service;

import java.util.List;
import org.springframework.web.multipart.MultipartFile;
import egovframework.let.co.master.material.domain.model.MaterialImageContentVO;
import egovframework.let.co.master.material.domain.model.MaterialImageVO;

public interface MaterialImageService {
    List<MaterialImageVO> listImages(Long tenantId, Long materialId) throws Exception;
    MaterialImageContentVO getImageContent(Long tenantId, Long materialId, Long imageId) throws Exception;
    MaterialImageVO addImage(Long tenantId, String actor, Long materialId, MultipartFile file) throws Exception;
    void deleteImage(Long tenantId, String actor, Long materialId, Long imageId) throws Exception;
}
