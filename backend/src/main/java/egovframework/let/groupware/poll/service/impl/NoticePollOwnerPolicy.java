package egovframework.let.groupware.poll.service.impl;

import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

import egovframework.com.cmm.LoginVO;
import egovframework.let.groupware.poll.domain.model.PollOwnerAccessVO;
import egovframework.let.groupware.poll.domain.model.PollOwnerRowVO;
import egovframework.let.groupware.poll.domain.repository.PollDAO;
import egovframework.let.groupware.poll.service.PollOwnerPolicy;

/** 공지사항. 조회·응답은 같은 테넌트 사용자, 편집은 공지 작성자 본인. */
@Component
public class NoticePollOwnerPolicy implements PollOwnerPolicy {
    public static final String OWNER_TYPE = "NOTICE";

    private final PollDAO dao;

    public NoticePollOwnerPolicy(PollDAO dao) {
        this.dao = dao;
    }

    @Override
    public String ownerType() {
        return OWNER_TYPE;
    }

    @Override
    public Map<Long, PollOwnerAccessVO> readable(LoginVO user, List<Long> ownerIds) throws Exception {
        if (user == null || user.getTenantId() == null || !StringUtils.hasText(user.getId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "인증 정보가 없습니다.");
        }
        Map<Long, PollOwnerAccessVO> result = new LinkedHashMap<Long, PollOwnerAccessVO>();
        if (ownerIds.isEmpty()) {
            return result;
        }
        Map<Long, PollOwnerRowVO> rows = new HashMap<Long, PollOwnerRowVO>();
        for (PollOwnerRowVO row : dao.selectNoticeOwners(user.getTenantId(), ownerIds)) {
            rows.put(row.getOwnerId(), row);
        }
        for (Long ownerId : ownerIds) {
            PollOwnerRowVO row = rows.get(ownerId);
            if (row != null) {
                result.put(ownerId, new PollOwnerAccessVO(user.getId().equals(row.getWriterId()), true, null));
            }
        }
        return result;
    }

    @Override
    public PollOwnerAccessVO require(LoginVO user, Long ownerId) throws Exception {
        PollOwnerAccessVO access = readable(user, Collections.singletonList(ownerId)).get(ownerId);
        if (access == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "공지를 찾을 수 없습니다.");
        }
        return access;
    }
}