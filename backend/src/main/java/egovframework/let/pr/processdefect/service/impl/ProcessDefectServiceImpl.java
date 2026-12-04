package egovframework.let.pr.processdefect.service.impl;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import egovframework.let.pr.processdefect.domain.model.DefectItemChangesVO;
import egovframework.let.pr.processdefect.domain.model.DefectItemVO;
import egovframework.let.pr.processdefect.domain.model.DefectProcessVO;
import egovframework.let.pr.processdefect.domain.model.ProcessDefectLinkChangesVO;
import egovframework.let.pr.processdefect.domain.model.ProcessDefectLinkVO;
import egovframework.let.pr.processdefect.domain.model.UnitOptionVO;
import egovframework.let.pr.processdefect.domain.repository.ProcessDefectDAO;
import egovframework.let.pr.processdefect.service.ProcessDefectService;

@Service("processDefectService")
public class ProcessDefectServiceImpl extends EgovAbstractServiceImpl implements ProcessDefectService {
    private final ProcessDefectDAO dao;

    public ProcessDefectServiceImpl(ProcessDefectDAO dao) {
        this.dao = dao;
    }

    @Override
    public List<DefectItemVO> listDefectItems(Long tenantId) {
        requireTenant(tenantId);
        return dao.listDefectItems(tenantId);
    }

    /** 불량항목 마스터를 삭제→수정→추가 순서로 저장한다. 연결된 공정이 있는 항목은 삭제를 거부한다. */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public List<DefectItemVO> saveDefectItems(Long tenantId, Long userId, DefectItemChangesVO changes) {
        requireTenant(tenantId);
        if (changes == null || changes.getInsertedRows() == null
                || changes.getUpdatedRows() == null || changes.getDeletedRows() == null) {
            throw new IllegalArgumentException("변경 행을 확인해 주세요.");
        }
        Set<String> ids = new HashSet<>();
        for (DefectItemVO row : changes.getDeletedRows()) requireSavedId(row, ids);
        for (DefectItemVO row : changes.getUpdatedRows()) {
            requireSavedId(row, ids);
            validateItem(tenantId, row);
        }
        for (DefectItemVO row : changes.getInsertedRows()) {
            requireNewId(row, ids);
            validateItem(tenantId, row);
        }

        for (DefectItemVO row : changes.getDeletedRows()) {
            if (dao.deleteDefectItem(idParams(tenantId, parseId(row.getId()))) != 1) {
                throw new IllegalArgumentException("연결된 공정이 있는 불량항목은 삭제할 수 없습니다.");
            }
        }
        for (DefectItemVO row : changes.getUpdatedRows()) {
            Map<String, Object> params = idParams(tenantId, parseId(row.getId()));
            params.put("row", row);
            params.put("userId", userId);
            if (dao.updateDefectItem(params) != 1) throw new IllegalArgumentException("대상 불량항목이 없습니다.");
        }
        for (DefectItemVO row : changes.getInsertedRows()) {
            Map<String, Object> params = new HashMap<>();
            params.put("tenantId", tenantId);
            params.put("row", row);
            params.put("userId", userId);
            if (dao.insertDefectItem(params) == null) throw new IllegalStateException("불량항목 저장 결과가 없습니다.");
        }
        return dao.listDefectItems(tenantId);
    }

    @Override
    public List<UnitOptionVO> listUnits(Long tenantId) {
        requireTenant(tenantId);
        return dao.listUnits(tenantId);
    }

    @Override
    public List<DefectProcessVO> listProcesses(Long tenantId) {
        requireTenant(tenantId);
        return dao.listProcesses(tenantId);
    }

    @Override
    public List<ProcessDefectLinkVO> listProcessDefectItems(Long tenantId, Long processId) {
        requireTenant(tenantId);
        requireProcess(processId);
        return dao.listProcessDefectItems(linkParams(tenantId, processId));
    }

    /** 공정-불량항목 연결을 삭제→추가 순서로 저장한다. 사용중지된 불량항목은 신규 연결에서 거부된다(DAO가 use_at='Y'만 연결). */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public List<ProcessDefectLinkVO> saveProcessDefectItems(Long tenantId, Long userId, Long processId, ProcessDefectLinkChangesVO changes) {
        requireTenant(tenantId);
        requireProcess(processId);
        if (changes == null || changes.getAddedDefectItemIds() == null || changes.getDeletedMapIds() == null) {
            throw new IllegalArgumentException("변경 내용을 확인해 주세요.");
        }

        for (Long mapId : changes.getDeletedMapIds()) {
            if (mapId == null || mapId <= 0) throw new IllegalArgumentException("삭제할 연결 정보를 확인해 주세요.");
            Map<String, Object> params = linkParams(tenantId, processId);
            params.put("mapId", mapId);
            if (dao.deleteProcessDefectItem(params) != 1) throw new IllegalArgumentException("대상 연결이 없거나 이미 삭제되었습니다.");
        }

        Set<Long> addedIds = new HashSet<>();
        for (Long defectItemId : changes.getAddedDefectItemIds()) {
            if (defectItemId == null || defectItemId <= 0) throw new IllegalArgumentException("추가할 불량항목을 선택해 주세요.");
            if (!addedIds.add(defectItemId)) throw new IllegalArgumentException("이미 추가 목록에 있는 불량항목입니다.");
            Map<String, Object> params = linkParams(tenantId, processId);
            params.put("defectItemId", defectItemId);
            params.put("userId", userId);
            if (dao.insertProcessDefectItem(params) == null) {
                throw new IllegalArgumentException("이미 연결되었거나 사용할 수 없는 불량항목입니다.");
            }
        }

        return dao.listProcessDefectItems(linkParams(tenantId, processId));
    }

    private void validateItem(Long tenantId, DefectItemVO row) {
        if (row.getName() == null || row.getName().trim().isEmpty() || row.getName().trim().length() > 100) {
            throw new IllegalArgumentException("이름은 1~100자로 입력해 주세요.");
        }
        if (row.getUseAt() == null || row.getUseAt().trim().isEmpty()) row.setUseAt("Y");
        if (!"Y".equals(row.getUseAt()) && !"N".equals(row.getUseAt())) {
            throw new IllegalArgumentException("사용여부를 확인해 주세요.");
        }
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("unitCode", row.getUnitCode());
        if (row.getUnitCode() == null || !dao.existsUnitCode(params)) {
            throw new IllegalArgumentException("단위를 확인해 주세요.");
        }
    }

    private void requireNewId(DefectItemVO row, Set<String> ids) {
        if (row == null || row.getId() == null || !ids.add(row.getId()) || !row.getId().matches("d:new-[A-Za-z0-9-]+")) {
            throw new IllegalArgumentException("신규 행 ID를 확인해 주세요.");
        }
    }

    private void requireSavedId(DefectItemVO row, Set<String> ids) {
        if (row == null || row.getId() == null || !ids.add(row.getId()) || !row.getId().matches("d:[1-9][0-9]*")) {
            throw new IllegalArgumentException("저장된 항목 ID를 확인해 주세요.");
        }
    }

    private Long parseId(String id) {
        return Long.valueOf(id.substring(2));
    }

    private Map<String, Object> idParams(Long tenantId, Long id) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("id", id);
        return params;
    }

    private Map<String, Object> linkParams(Long tenantId, Long processId) {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("processId", processId);
        return params;
    }

    private void requireTenant(Long tenantId) {
        if (tenantId == null || tenantId <= 0) throw new IllegalArgumentException("테넌트를 확인해 주세요.");
    }

    private void requireProcess(Long processId) {
        if (processId == null || processId <= 0) throw new IllegalArgumentException("공정을 선택해 주세요.");
    }
}
