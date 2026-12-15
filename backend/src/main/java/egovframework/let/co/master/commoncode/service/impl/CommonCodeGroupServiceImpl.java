package egovframework.let.co.master.commoncode.service.impl;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

import org.egovframe.rte.fdl.cmmn.EgovAbstractServiceImpl;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.let.co.master.commoncode.domain.model.CommonCodeGroupSaveRequestVO;
import egovframework.let.co.master.commoncode.domain.model.CommonCodeGroupSearchCondition;
import egovframework.let.co.master.commoncode.domain.model.CommonCodeGroupVO;
import egovframework.let.co.master.commoncode.domain.repository.CommonCodeGroupDAO;
import egovframework.let.co.master.commoncode.service.CommonCodeGroupService;

@Service("commonCodeGroupService")
public class CommonCodeGroupServiceImpl extends EgovAbstractServiceImpl implements CommonCodeGroupService {

    private final CommonCodeGroupDAO commonCodeGroupDAO;

    public CommonCodeGroupServiceImpl(CommonCodeGroupDAO commonCodeGroupDAO) {
        this.commonCodeGroupDAO = commonCodeGroupDAO;
    }

    @Override
    public List<CommonCodeGroupVO> listGroups(Long tenantId) throws Exception {
        return commonCodeGroupDAO.selectGroupList(tenantId);
    }

    @Override
    public List<CommonCodeGroupVO> listGroups(Long tenantId, CommonCodeGroupSearchCondition condition) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        if (condition != null) {
            putSearchValue(params, "keyword", condition.getKeyword());
            putSearchValue(params, "groupCode", condition.getGroupCode());
            putSearchValue(params, "groupNm", condition.getGroupNm());
            putSearchValue(params, "groupDc", condition.getGroupDc());
            putSearchValue(params, "moduleCd", condition.getModuleCd());
        }
        return commonCodeGroupDAO.selectGroupList(params);
    }

    private String resolveModuleCd(Long tenantId, String moduleCd) throws Exception {
        if (!StringUtils.hasText(moduleCd)) {
            return null;
        }
        String normalized = moduleCd.trim();
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("moduleCd", normalized);
        if (commonCodeGroupDAO.countModuleByCode(params) == 0) {
            throw new IllegalArgumentException("등록되지 않은 모듈입니다: " + moduleCd);
        }
        return normalized;
    }

    private void putSearchValue(Map<String, Object> params, String key, String value) {
        if (StringUtils.hasText(value)) {
            params.put(key, value.trim());
        }
    }

    @Override
    @Transactional
    public CommonCodeGroupVO createGroup(Long tenantId, CommonCodeGroupSaveRequestVO payload, boolean platformAdmin) throws Exception {
        if (!StringUtils.hasText(payload.getGroupCode())) {
            throw new IllegalArgumentException("그룹 코드는 필수입니다.");
        }
        if (!StringUtils.hasText(payload.getGroupNm())) {
            throw new IllegalArgumentException("그룹명은 필수입니다.");
        }

        String codeLockYn = resolveCodeLockYn(null, payload, platformAdmin);
        validateParentGroup(tenantId, payload.getParentGroupId(), null);
        validateGroupCodeDuplication(tenantId, payload.getGroupCode(), null);

        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("groupCode", payload.getGroupCode().trim());
        params.put("groupNm", payload.getGroupNm().trim());
        params.put("groupDc", payload.getGroupDc());
        params.put("moduleCd", resolveModuleCd(tenantId, payload.getModuleCd()));
        params.put("parentGroupId", payload.getParentGroupId());
        params.put("sortOrder", payload.getSortOrder() == null ? 0 : payload.getSortOrder());
        params.put("useAt", "N".equalsIgnoreCase(payload.getUseAt()) ? "N" : "Y");
        params.put("codeLockYn", codeLockYn);

        Long newId = commonCodeGroupDAO.insertGroup(params);
        return findByIdOrThrow(tenantId, newId);
    }

    @Override
    @Transactional
    public CommonCodeGroupVO updateGroup(Long tenantId, Long groupId, CommonCodeGroupSaveRequestVO payload, boolean platformAdmin) throws Exception {
        if (!StringUtils.hasText(payload.getGroupNm())) {
            throw new IllegalArgumentException("그룹명은 필수입니다.");
        }

        CommonCodeGroupVO existing = findByIdOrThrow(tenantId, groupId);
        String codeLockYn = resolveCodeLockYn(existing, payload, platformAdmin);
        if (isLocked(existing)) {
            rejectIfLockedStructureChanged(existing, payload);
        }
        if (payload.getParentGroupId() != null && payload.getParentGroupId().equals(groupId)) {
            throw new IllegalArgumentException("자기 자신을 상위 그룹으로 지정할 수 없습니다.");
        }

        validateParentGroup(tenantId, payload.getParentGroupId(), groupId);
        if (StringUtils.hasText(payload.getGroupCode())) {
            validateGroupCodeDuplication(tenantId, payload.getGroupCode().trim(), groupId);
        }

        Map<String, Object> params = new HashMap<>();
        params.put("groupId", groupId);
        params.put("tenantId", tenantId);
        params.put("groupCode", payload.getGroupCode() == null ? existing.getGroupCode() : payload.getGroupCode().trim());
        params.put("groupNm", payload.getGroupNm().trim());
        params.put("groupDc", payload.getGroupDc());
        params.put("moduleCd", resolveModuleCd(tenantId, payload.getModuleCd()));
        params.put("parentGroupId", payload.getParentGroupId());
        params.put("sortOrder", payload.getSortOrder() == null ? 0 : payload.getSortOrder());
        params.put("useAt", "N".equalsIgnoreCase(payload.getUseAt()) ? "N" : "Y");
        if (codeLockYn != null) {
            params.put("codeLockYn", codeLockYn);
        }
        commonCodeGroupDAO.updateGroup(params);

        return findByIdOrThrow(tenantId, groupId);
    }

    @Override
    @Transactional
    public void deleteGroup(Long tenantId, Long groupId) throws Exception {
        CommonCodeGroupVO group = findByIdOrThrow(tenantId, groupId);
        if (isLocked(group)) {
            throw lockedConflict();
        }
        Map<String, Object> params = new HashMap<>();
        params.put("groupId", groupId);
        params.put("tenantId", tenantId);

        int childCount = commonCodeGroupDAO.countChildGroups(params);
        if (childCount > 0) {
            throw new IllegalArgumentException("하위 그룹이 존재하는 그룹은 삭제할 수 없습니다.");
        }
        int itemCount = commonCodeGroupDAO.countItemsByGroupId(params);
        if (itemCount > 0) {
            throw new IllegalArgumentException("상세코드가 존재하는 그룹은 삭제할 수 없습니다.");
        }

        commonCodeGroupDAO.deleteGroup(params);
    }

    /**
     * 잠금값을 결정한다. 미전송이면 수정은 null(컬럼을 쓰지 않아 동시 변경을 덮어쓰지 않음), 신규는 N이다.
     * Y/N 외 값은 입력 오류이며, 기존값과 다르게 바꾸려면 플랫폼 관리자여야 한다.
     */
    private String resolveCodeLockYn(CommonCodeGroupVO existing, CommonCodeGroupSaveRequestVO payload, boolean platformAdmin) {
        String current = existing != null && "Y".equals(existing.getCodeLockYn()) ? "Y" : "N";
        if (payload.getCodeLockYn() == null) {
            return existing == null ? "N" : null;
        }
        String trimmed = payload.getCodeLockYn().trim();
        if (!"Y".equalsIgnoreCase(trimmed) && !"N".equalsIgnoreCase(trimmed)) {
            throw new IllegalArgumentException("잠금 여부는 Y 또는 N이어야 합니다.");
        }
        String requested = "Y".equalsIgnoreCase(trimmed) ? "Y" : "N";
        if (!requested.equals(current) && !platformAdmin) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "잠금 설정은 플랫폼 관리자만 변경할 수 있습니다.");
        }
        return requested;
    }

    private boolean isLocked(CommonCodeGroupVO group) {
        return "Y".equals(group.getCodeLockYn());
    }

    /** 잠긴 그룹은 그룹코드·상위 그룹 변경과 비활성화를 허용하지 않는다(이름·설명·정렬순서는 허용). */
    private void rejectIfLockedStructureChanged(CommonCodeGroupVO existing, CommonCodeGroupSaveRequestVO payload) {
        boolean codeChanged = payload.getGroupCode() != null
                && !payload.getGroupCode().trim().equals(existing.getGroupCode());
        String requestedUseAt = "N".equalsIgnoreCase(payload.getUseAt()) ? "N" : "Y";
        String currentUseAt = "N".equalsIgnoreCase(existing.getUseAt()) ? "N" : "Y";
        boolean parentChanged = !Objects.equals(payload.getParentGroupId(), existing.getParentGroupId());
        if (codeChanged || parentChanged || !requestedUseAt.equals(currentUseAt)) {
            throw lockedConflict();
        }
    }

    private ResponseStatusException lockedConflict() {
        return new ResponseStatusException(HttpStatus.CONFLICT, "잠긴 공통코드 그룹은 변경할 수 없습니다.");
    }

    private CommonCodeGroupVO findByIdOrThrow(Long tenantId, Long groupId) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("groupId", groupId);
        CommonCodeGroupVO group = commonCodeGroupDAO.selectGroupById(params);
        if (group == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "공통코드 그룹을 찾을 수 없습니다.");
        }
        return group;
    }

    private void validateGroupCodeDuplication(Long tenantId, String groupCode, Long excludeId) throws Exception {
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("groupCode", groupCode.trim());
        Long existingId = commonCodeGroupDAO.selectGroupIdByCode(params);
        if (existingId != null && (excludeId == null || !excludeId.equals(existingId))) {
            throw new IllegalArgumentException("이미 사용 중인 그룹 코드입니다.");
        }
    }

    private void validateParentGroup(Long tenantId, Long parentGroupId, Long groupId) throws Exception {
        if (parentGroupId == null) {
            return;
        }
        if (groupId != null && parentGroupId.equals(groupId)) {
            throw new IllegalArgumentException("자기 자신을 상위 그룹으로 지정할 수 없습니다.");
        }

        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", tenantId);
        params.put("groupId", parentGroupId);
        CommonCodeGroupVO parentGroup = commonCodeGroupDAO.selectGroupById(params);
        if (parentGroup == null) {
            throw new IllegalArgumentException("상위 그룹이 현재 테넌트에 속하지 않습니다.");
        }

        if (groupId != null) {
            if (isDescendantOf(groupId, parentGroupId, tenantId)) {
                throw new IllegalArgumentException("상위 그룹은 하위 그룹으로 지정할 수 없습니다.");
            }
        }
    }

    private boolean isDescendantOf(Long groupId, Long candidateParentGroupId, Long tenantId) throws Exception {
        // candidateParentGroupId가 groupId의 하위 그룹이면(조상 방향으로 올라가다 groupId를 만나면) 순환 참조이다.
        Long currentId = candidateParentGroupId;
        while (currentId != null) {
            if (currentId.equals(groupId)) {
                return true;
            }
            Map<String, Object> params = new HashMap<>();
            params.put("tenantId", tenantId);
            params.put("groupId", currentId);
            CommonCodeGroupVO current = commonCodeGroupDAO.selectGroupById(params);
            if (current == null) {
                return false;
            }
            currentId = current.getParentGroupId();
        }
        return false;
    }
}
