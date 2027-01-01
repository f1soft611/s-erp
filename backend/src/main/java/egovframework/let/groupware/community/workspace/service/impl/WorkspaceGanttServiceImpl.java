package egovframework.let.groupware.community.workspace.service.impl;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceGanttItemVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceGanttVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceRoomVO;
import egovframework.let.groupware.community.workspace.domain.model.WorkspaceUserVO;
import egovframework.let.groupware.community.workspace.domain.repository.WorkspaceDAO;
import egovframework.let.groupware.community.workspace.service.WorkspaceAccessService;
import egovframework.let.groupware.community.workspace.service.WorkspaceGanttService;

@Service
public class WorkspaceGanttServiceImpl implements WorkspaceGanttService {

    private static final int MAX_ITEMS = 500;
    private static final int MAX_DAYS = 100;

    private final WorkspaceDAO workspaceDAO;
    private final WorkspaceAccessService accessService;

    public WorkspaceGanttServiceImpl(WorkspaceDAO workspaceDAO, WorkspaceAccessService accessService) {
        this.workspaceDAO = workspaceDAO;
        this.accessService = accessService;
    }

    @Override
    public WorkspaceGanttVO gantt(LoginVO user, Long roomId, String from, String to) throws Exception {
        accessService.requireMenuPermission(user);
        WorkspaceUserVO me = accessService.requireUser(user);
        accessService.requireRoomLevel(user, me, roomId, WorkspaceAccessService.LEVEL_READ, "");
        LocalDate first = date(from);
        LocalDate last = date(to);
        if (last.isBefore(first) || ChronoUnit.DAYS.between(first, last) > MAX_DAYS) {
            throw badRequest("조회 기간을 확인해 주세요.");
        }
        Map<String, Object> params = new HashMap<>();
        params.put("tenantId", user.getTenantId());
        params.put("roomId", roomId);
        WorkspaceRoomVO room = workspaceDAO.selectRoomById(params);
        if (room == null || room.getStartFieldId() == null || room.getEndFieldId() == null) {
            throw badRequest("방 설정에서 시작일·종료일 항목을 먼저 지정해 주세요.");
        }
        params.put("from", first.toString());
        params.put("to", last.toString());
        params.put("startKey", key(room.getStartFieldId()));
        params.put("endKey", key(room.getEndFieldId()));
        // 지정하지 않은 항목은 어떤 값과도 맞지 않는 빈 키를 쓴다.
        params.put("assigneeKey", key(room.getAssigneeFieldId()));
        params.put("progressKey", key(room.getProgressFieldId()));
        params.put("limit", MAX_ITEMS + 1);

        List<WorkspaceGanttItemVO> items = workspaceDAO.selectGanttItems(params);
        if (items == null) {
            items = new ArrayList<>();
        }
        WorkspaceGanttVO result = new WorkspaceGanttVO();
        result.setTruncated(items.size() > MAX_ITEMS);
        result.setItems(result.isTruncated() ? new ArrayList<>(items.subList(0, MAX_ITEMS)) : items);
        result.setUndated(workspaceDAO.countUndatedPosts(params));
        return result;
    }

    private static String key(Long fieldId) {
        return fieldId == null ? "" : "f" + fieldId;
    }

    private static LocalDate date(String value) {
        try {
            return LocalDate.parse(value == null ? "" : value.trim());
        } catch (DateTimeParseException e) {
            throw badRequest("조회 기간을 확인해 주세요.");
        }
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
