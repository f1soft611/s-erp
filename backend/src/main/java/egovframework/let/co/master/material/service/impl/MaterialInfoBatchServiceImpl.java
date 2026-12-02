package egovframework.let.co.master.material.service.impl;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.HashSet;
import java.util.Set;
import java.util.stream.Stream;
import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import egovframework.let.co.master.material.domain.model.MaterialInfoBatchChangeSetVO;
import egovframework.let.co.master.material.domain.model.MaterialInfoBatchSaveRequestVO;
import egovframework.let.co.master.material.domain.model.MaterialInfoBatchSaveResultVO;
import egovframework.let.co.master.material.domain.model.MaterialInfoChangeVO;
import egovframework.let.co.master.material.domain.model.MaterialInfoVO;
import egovframework.let.co.master.material.service.MaterialInfoService;
import egovframework.let.co.master.material.service.MaterialInfoBatchService;

@Service("materialInfoBatchService")
public class MaterialInfoBatchServiceImpl extends EgovAbstractServiceImpl implements MaterialInfoBatchService {
    private final MaterialInfoService service;
    public MaterialInfoBatchServiceImpl(MaterialInfoService service) { this.service = service; }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public MaterialInfoBatchSaveResultVO saveBatch(Long tenantId, String actor, MaterialInfoBatchSaveRequestVO payload) throws Exception {
        if (payload == null || payload.getMaterials() == null) throw new IllegalArgumentException("품목 변경 집합이 필요합니다.");
        MaterialInfoBatchChangeSetVO changes = payload.getMaterials();
        if (changes.getInsertedRows() == null || changes.getUpdatedRows() == null || changes.getDeletedRows() == null) {
            throw new IllegalArgumentException("품목 변경 배열은 null일 수 없습니다.");
        }
        if (!changes.getDeletedRows().isEmpty()) throw new IllegalArgumentException("품목 삭제는 지원하지 않습니다.");
        validateRows(changes.getInsertedRows(), false);
        validateRows(changes.getUpdatedRows(), true);
        Set<String> requestIds = new HashSet<>();
        Stream.concat(changes.getInsertedRows().stream(), changes.getUpdatedRows().stream()).forEach(row -> {
            if (StringUtils.hasText(row.getMaterialId()) && !requestIds.add(row.getMaterialId())) {
                throw new IllegalArgumentException("품목 요청 행 ID가 중복되었습니다.");
            }
        });
        MaterialInfoBatchSaveResultVO result = new MaterialInfoBatchSaveResultVO();
        for (MaterialInfoChangeVO row : changes.getInsertedRows()) {
            MaterialInfoVO saved = service.createMaterial(tenantId, actor, row);
            result.getMaterials().add(saved);
            if (StringUtils.hasText(row.getMaterialId())) result.getRowIdMappings().put(row.getMaterialId(), saved.getMaterialId());
        }
        for (MaterialInfoChangeVO row : inProcessingOrder(changes.getUpdatedRows())) {
            MaterialInfoVO saved = service.updateMaterial(tenantId, actor, requireId(row.getMaterialId()), row);
            result.getMaterials().add(saved);
            result.getRowIdMappings().put(row.getMaterialId(), saved.getMaterialId());
        }
        return result;
    }

    /**
     * 상위·하위를 한 번에 저장해도 검증이 통과하도록 순서를 정한다: 미사용으로 바꾸는 행은 하위 품목을 먼저,
     * 사용으로 두거나 바꾸는 행은 상위 품목을 먼저 처리한다. 같은 분류 안에서는 요청 순서를 유지한다.
     */
    private List<MaterialInfoChangeVO> inProcessingOrder(List<MaterialInfoChangeVO> rows) {
        List<MaterialInfoChangeVO> ordered = new ArrayList<>(rows);
        Collections.sort(ordered, new Comparator<MaterialInfoChangeVO>() {
            @Override
            public int compare(MaterialInfoChangeVO left, MaterialInfoChangeVO right) {
                return priority(left) - priority(right);
            }
        });
        return ordered;
    }

    private static int priority(MaterialInfoChangeVO row) {
        boolean child = row.getParentMaterialId() != null;
        if ("N".equals(row.getUseAt())) return child ? 0 : 1;
        return child ? 3 : 2;
    }

    private void validateRows(List<MaterialInfoChangeVO> rows, boolean update) {
        for (MaterialInfoChangeVO row : rows) {
            if (row == null) throw new IllegalArgumentException("품목 변경 행이 비어 있습니다.");
            if (!StringUtils.hasText(row.getMaterialName())) throw new IllegalArgumentException("품목명은 필수입니다.");
            if (!StringUtils.hasText(row.getMaterialTypeCode())) throw new IllegalArgumentException("품목계정코드는 필수입니다.");
            if (update) {
                requireId(row.getMaterialId());
                if (!StringUtils.hasText(row.getMaterialCode())) throw new IllegalArgumentException("품목코드는 필수입니다.");
            }
        }
    }

    private Long requireId(String raw) {
        if (raw != null && raw.trim().matches("[0-9]+")) {
            try {
                long id = Long.parseLong(raw.trim());
                if (id > 0) return id;
            } catch (NumberFormatException ex) {
                throw new IllegalArgumentException("품목 수정 시 올바른 ID가 필요합니다.", ex);
            }
        }
        throw new IllegalArgumentException("품목 수정 시 올바른 ID가 필요합니다.");
    }
}
