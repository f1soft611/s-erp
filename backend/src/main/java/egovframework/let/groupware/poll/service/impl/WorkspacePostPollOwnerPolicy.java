package egovframework.let.groupware.poll.service.impl;

import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;
import egovframework.let.groupware.poll.domain.model.PollOwnerAccessVO;
import egovframework.let.groupware.poll.domain.model.PollOwnerRowVO;
import egovframework.let.groupware.poll.domain.repository.PollDAO;
import egovframework.let.groupware.poll.service.PollOwnerPolicy;

/** Works 글. 조회·응답은 방을 볼 수 있는 사용자, 편집은 방 쓰기 권한이 있는 등록자 본인. */
@Component
public class WorkspacePostPollOwnerPolicy implements PollOwnerPolicy {
    public static final String OWNER_TYPE = "WORKSPACE_POST";

    private final PollDAO dao;
    private final WorkspaceAccessService accessService;

    public WorkspacePostPollOwnerPolicy(PollDAO dao, WorkspaceAccessService accessService) {
        this.dao = dao;
        this.accessService = accessService;
    }

    @Override
    public String ownerType() {
        return OWNER_TYPE;
    }

    @Override
    public Map<Long, PollOwnerAccessVO> readable(LoginVO user, List<Long> ownerIds) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        Map<Long, PollOwnerAccessVO> result = new LinkedHashMap<Long, PollOwnerAccessVO>();
        if (ownerIds.isEmpty()) {
            return result;
        }
        Map<Long, PollOwnerRowVO> rows = new HashMap<Long, PollOwnerRowVO>();
        for (PollOwnerRowVO row : dao.selectWorkspacePostOwners(user.getTenantId(), ownerIds)) {
            rows.put(row.getOwnerId(), row);
        }
        Map<Long, Integer> roomRanks = new HashMap<Long, Integer>();
        for (Long ownerId : ownerIds) {
            PollOwnerRowVO row = rows.get(ownerId);
            if (row == null) {
                continue;
            }
            Integer rank = roomRanks.get(row.getRoomId());
            if (rank == null) {
                rank = roomRank(user, me, row.getRoomId());
                roomRanks.put(row.getRoomId(), rank);
            }
            if (rank.intValue() < WorkspaceAccessService.LEVEL_READ) {
                continue;
            }
            boolean editable = rank.intValue() >= WorkspaceAccessService.LEVEL_WRITE
                    && user.getId().equals(row.getWriterId());
            result.put(ownerId, new PollOwnerAccessVO(editable, true, null));
        }
        return result;
    }

    @Override
    public PollOwnerAccessVO require(LoginVO user, Long ownerId) throws Exception {
        PollOwnerAccessVO access = readable(user, Collections.singletonList(ownerId)).get(ownerId);
        if (access == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "글을 찾을 수 없습니다.");
        }
        return access;
    }

    /** 볼 수 없는 방은 0. 그 밖의 오류는 그대로 던진다. */
    private int roomRank(LoginVO user, WorkspaceUserVO me, Long roomId) throws Exception {
        try {
            return accessService.requireRoomLevel(user, me, roomId, WorkspaceAccessService.LEVEL_READ, "");
        } catch (ResponseStatusException e) {
            if (e.getStatus() == HttpStatus.NOT_FOUND || e.getStatus() == HttpStatus.FORBIDDEN) {
                return 0;
            }
            throw e;
        }
    }
}
