package egovframework.let.system.accounts.service;

import java.util.List;

import egovframework.let.system.accounts.domain.model.AccountPasswordResetVO;
import egovframework.let.system.accounts.domain.model.AccountVO;

/** 계정관리(허용/미허용, 비밀번호 초기화, 잠금 해제, 역할). 계정 발급은 사원관리에서 한다. */
public interface AccountService {

    /**
     * platformAdmin 은 컨트롤러가 인증 사용자에서 판정해 넘긴다. false 이면 PLATFORM_ADMIN 역할 보유 계정은 존재하지 않는 계정처럼
     * 취급한다(목록 제외, 변경 시 404). status: ALL, ACTIVE, DISABLED, LOCKED, RETIRED(비어 있으면 ALL).
     */
    List<AccountVO> listAccounts(Long tenantId, String keyword, String status, boolean platformAdmin) throws Exception;

    AccountVO updateStatus(Long tenantId, Long actorUserId, String actorLoginCode, Long loginId, String useAt,
            boolean platformAdmin)
            throws Exception;

    AccountPasswordResetVO resetPassword(Long tenantId, Long actorUserId, Long loginId, boolean platformAdmin) throws Exception;

    AccountVO unlock(Long tenantId, Long actorUserId, Long loginId, boolean platformAdmin) throws Exception;

    AccountVO updateRoles(Long tenantId, Long actorUserId, Long loginId, List<Long> roleIds,
            boolean platformAdmin) throws Exception;
}
