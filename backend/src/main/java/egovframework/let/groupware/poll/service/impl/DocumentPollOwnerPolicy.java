package egovframework.let.groupware.poll.service.impl;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.approval.common.service.DocumentApprovalAccessService;
import egovframework.let.groupware.poll.domain.model.PollOwnerAccessVO;
import egovframework.let.groupware.poll.domain.model.PollOwnerRowVO;
import egovframework.let.groupware.poll.domain.repository.PollDAO;
import egovframework.let.groupware.poll.service.PollOwnerPolicy;

/**
 * 전자결재 문서. 조회는 문서 관련자, 편집은 기안자 본인 + 임시저장·보완요청, 응답은 결재신청(임시저장 아님) 뒤.
 */
@Component
public class DocumentPollOwnerPolicy implements PollOwnerPolicy {
    public static final String OWNER_TYPE = "DOCUMENT";
    private static final List<String> EDITABLE_STATUSES = Arrays.asList("DRAFT", "REVISION_REQUESTED");
    private static final String DRAFT = "DRAFT";

    private final PollDAO dao;
    private final DocumentApprovalAccessService accessService;

    public DocumentPollOwnerPolicy(PollDAO dao, DocumentApprovalAccessService accessService) {
        this.dao = dao;
        this.accessService = accessService;
    }

    @Override
    public String ownerType() {
        return OWNER_TYPE;
    }

    @Override
    public Map<Long, PollOwnerAccessVO> readable(LoginVO user, List<Long> ownerIds) throws Exception {
        List<Long> visible = new ArrayList<Long>();
        for (Long ownerId : ownerIds) {
            try {
                accessService.requireRelatedDocument(user, ownerId);
                visible.add(ownerId);
            } catch (ResponseStatusException exception) {
                if (exception.getStatus() != HttpStatus.NOT_FOUND) {
                    throw exception;
                }
            }
        }
        Map<Long, PollOwnerAccessVO> result = new LinkedHashMap<Long, PollOwnerAccessVO>();
        if (visible.isEmpty()) {
            return result;
        }
        Map<Long, PollOwnerRowVO> rows = new HashMap<Long, PollOwnerRowVO>();
        for (PollOwnerRowVO row : dao.selectDocumentOwners(user.getTenantId(), visible)) {
            rows.put(row.getOwnerId(), row);
        }
        for (Long ownerId : visible) {
            PollOwnerRowVO row = rows.get(ownerId);
            if (row != null) {
                result.put(ownerId, access(user, row));
            }
        }
        return result;
    }

    @Override
    public PollOwnerAccessVO require(LoginVO user, Long ownerId) throws Exception {
        PollOwnerAccessVO access = readable(user, Collections.singletonList(ownerId)).get(ownerId);
        if (access == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "문서를 찾을 수 없습니다.");
        }
        return access;
    }

    private PollOwnerAccessVO access(LoginVO user, PollOwnerRowVO row) {
        String drafterId = row.getWriterId();
        boolean drafter = drafterId != null && (drafterId.equals(user.getId()) || drafterId.equals(user.getUniqId()));
        boolean editable = drafter && EDITABLE_STATUSES.contains(row.getStatus());
        boolean respondable = row.getStatus() != null && !DRAFT.equals(row.getStatus());
        return new PollOwnerAccessVO(editable, respondable, respondable ? null : "결재신청 후 응답할 수 있습니다.");
    }
}