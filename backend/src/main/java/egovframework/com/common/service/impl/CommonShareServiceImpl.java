package egovframework.com.common.service.impl;

import egovframework.let.system.tenants.routing.TenantFeatureGuard;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.Arrays;
import java.util.Collections;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import egovframework.com.common.domain.model.CommonShareLinkVO;
import egovframework.com.common.domain.repository.CommonShareDAO;
import egovframework.com.common.service.CommonShareService;
import egovframework.com.common.service.ShareAccessException;
import egovframework.com.common.service.ShareAccessException.Reason;
import egovframework.com.common.service.ShareConflictException;
import egovframework.com.common.service.ShareCredentialGenerator;
import egovframework.com.common.service.ShareUnavailableException;

@Service("commonShareService")
public class CommonShareServiceImpl implements CommonShareService {

    private static final long DAY_MS = 24L * 60 * 60 * 1000;
    private static final long MINUTE_MS = 60L * 1000;
    private static final Set<String> ALLOWED_DOC_TYPES =
            Collections.unmodifiableSet(new HashSet<String>(Arrays.asList(DOC_TYPE_SALES_STATEMENT, DOC_TYPE_PURCHASE_ORDER)));

    private final CommonShareDAO dao;
    private final ShareCredentialGenerator generator;
    private final Clock clock;
    private final int expireDays;
    private final int maxFail;
    private final int lockMinutes;
    private final int maxPayloadBytes;

    @Autowired
    public CommonShareServiceImpl(CommonShareDAO dao, ShareCredentialGenerator generator,
            @Value("${common.share.expire-days:7}") int expireDays,
            @Value("${common.share.max-fail:5}") int maxFail,
            @Value("${common.share.lock-minutes:10}") int lockMinutes,
            @Value("${common.share.max-payload-bytes:1048576}") int maxPayloadBytes) {
        this(dao, generator, Clock.systemDefaultZone(), expireDays, maxFail, lockMinutes, maxPayloadBytes);
    }

    CommonShareServiceImpl(CommonShareDAO dao, ShareCredentialGenerator generator, Clock clock, int expireDays,
            int maxFail, int lockMinutes, int maxPayloadBytes) {
        this.dao = dao;
        this.generator = generator;
        this.clock = clock;
        this.expireDays = expireDays;
        this.maxFail = maxFail;
        this.lockMinutes = lockMinutes;
        this.maxPayloadBytes = maxPayloadBytes;
    }

    private Date now() {
        return new Date(clock.millis());
    }

    @Override
    public CreatedShare create(Long tenantId, String userId, String docType, Long docRefId, String docTitle,
            String payloadJson) throws Exception {
        TenantFeatureGuard.requireCentralDb();
        if (tenantId == null || userId == null || userId.trim().isEmpty()) {
            throw new IllegalArgumentException("공유 요청 정보가 올바르지 않습니다.");
        }
        if (docType == null || !ALLOWED_DOC_TYPES.contains(docType)) {
            throw new IllegalArgumentException("공유할 수 없는 문서 종류입니다.");
        }
        if (docTitle == null || docTitle.trim().isEmpty()) {
            throw new IllegalArgumentException("문서 제목이 필요합니다.");
        }
        if (payloadJson == null || payloadJson.trim().isEmpty()) {
            throw new IllegalArgumentException("공유할 내용이 비어 있습니다.");
        }
        if (payloadJson.getBytes(StandardCharsets.UTF_8).length > maxPayloadBytes) {
            throw new IllegalArgumentException("공유할 내용이 너무 큽니다.");
        }

        // 문서당 유효한 공유는 하나. 만료된 것은 자동으로 닫고, 남아 있으면 기존 공유를 먼저 취소하게 한다.
        Date now = now();
        dao.closeExpiredShares(tenantId, docType, docRefId, now);
        if (dao.countActiveShares(tenantId, docType, docRefId, now) > 0) {
            throw new ShareConflictException();
        }

        String code = generator.newCode();
        String salt = generator.newSalt();
        CommonShareLinkVO vo = new CommonShareLinkVO();
        vo.setTenantId(tenantId);
        vo.setCodeSalt(salt);
        vo.setCodeHash(generator.hash(code, salt));
        vo.setDocType(docType);
        vo.setDocRefId(docRefId);
        vo.setDocTitle(docTitle.trim());
        vo.setPayload(payloadJson);
        vo.setExpiresAt(new Date(clock.millis() + expireDays * DAY_MS));
        vo.setCreatedBy(userId);
        for (int attempt = 0; attempt < 5; attempt++) {
            vo.setShareToken(generator.newShortToken());
            try {
                Long shareId = dao.insertShare(vo);
                if (shareId != null) {
                    return new CreatedShare(shareId, vo.getShareToken(), code, vo.getExpiresAt());
                }
            } catch (DuplicateKeyException e) {
                throw new ShareConflictException();
            }
        }
        throw new IllegalStateException("공유 링크를 생성하지 못했습니다.");
    }

    @Override
    public void cancel(Long tenantId, String userId, Long shareId) throws Exception {
        CommonShareLinkVO share = requireShare(tenantId, shareId);
        if (userId == null || !userId.equals(share.getCreatedBy())) {
            throw new AccessDeniedException("공유를 만든 사용자만 취소할 수 있습니다.");
        }
        dao.cancelShare(tenantId, shareId, userId);
    }

    @Override
    public List<CommonShareLinkVO> listByDocument(Long tenantId, String docType, Long docRefId) throws Exception {
        List<CommonShareLinkVO> list = dao.selectShareListByDocument(tenantId, docType, docRefId);
        for (CommonShareLinkVO vo : list) {
            vo.setStatus(statusOf(vo));
        }
        return list;
    }

    @Override
    public CommonShareLinkVO requireOwnedShareWithCode(Long tenantId, String userId, Long shareId, String code)
            throws Exception {
        CommonShareLinkVO share = requireShare(tenantId, shareId);
        if (userId == null || !userId.equals(share.getCreatedBy())) {
            throw new AccessDeniedException("공유를 만든 사용자만 사용할 수 있습니다.");
        }
        if (!isShortToken(share.getShareToken()) || !"ACTIVE".equals(statusOf(share))
                || !generator.matches(code, share.getCodeSalt(), share.getCodeHash())) {
            throw new ShareUnavailableException();
        }
        return share;
    }

    @Override
    public ShareMeta findMeta(String token, String ip, String userAgent) throws Exception {
        CommonShareLinkVO share = isShortToken(token) ? dao.selectShareByToken(token) : null;
        if (share == null) {
            return new ShareMeta(null, null, false);
        }
        String status = statusOf(share);
        if ("CANCELED".equals(status)) {
            dao.insertAccessLog(share.getShareId(), "CANCELED_OPEN", ip, userAgent);
            return new ShareMeta(null, null, false, "CANCELED");
        }
        if ("EXPIRED".equals(status)) {
            dao.insertAccessLog(share.getShareId(), "EXPIRED_OPEN", ip, userAgent);
            return new ShareMeta(null, null, false, "EXPIRED");
        }
        dao.insertAccessLog(share.getShareId(), "LINK_OPEN", ip, userAgent);
        return new ShareMeta(share.getDocType(), share.getDocTitle(), true);
    }

    @Override
    public String verify(String token, String code, String ip, String userAgent) throws Exception {
        CommonShareLinkVO share = isShortToken(token) ? dao.selectShareByToken(token) : null;
        if (share == null) {
            throw new ShareAccessException();
        }
        String status = statusOf(share);
        if (!"ACTIVE".equals(status)) {
            dao.insertAccessLog(share.getShareId(),
                    "CANCELED".equals(status) ? "CANCELED_OPEN" : "EXPIRED_OPEN", ip, userAgent);
            throw new ShareAccessException("CANCELED".equals(status) ? Reason.CANCELED : Reason.EXPIRED);
        }
        Date now = now();
        // 비교 전에 시도를 먼저 예약한다(잠금 중이면 0). 동시 요청도 maxFail회를 넘겨 비교하지 못한다.
        int attempt = dao.reserveAttempt(share.getShareId(), maxFail, now,
                new Date(now.getTime() + lockMinutes * MINUTE_MS));
        if (attempt == 0 || !generator.matches(code, share.getCodeSalt(), share.getCodeHash())) {
            dao.insertAccessLog(share.getShareId(), "CODE_FAIL", ip, userAgent);
            throw new ShareAccessException(attempt == 0 || attempt >= maxFail ? Reason.LOCKED : Reason.CODE_INVALID);
        }
        dao.resetFailures(share.getShareId());
        dao.insertAccessLog(share.getShareId(), "CODE_OK", ip, userAgent);
        return share.getPayload();
    }

    @Override
    public void logPrint(String token, String ip, String userAgent) throws Exception {
        CommonShareLinkVO share = isShortToken(token) ? dao.selectShareByToken(token) : null;
        if (share != null && "ACTIVE".equals(statusOf(share))) {
            dao.insertAccessLog(share.getShareId(), "PRINT", ip, userAgent);
        }
    }

    private CommonShareLinkVO requireShare(Long tenantId, Long shareId) throws Exception {
        CommonShareLinkVO share = tenantId == null || shareId == null ? null : dao.selectShareById(tenantId, shareId);
        if (share == null) {
            throw new ShareUnavailableException();
        }

        return share;
    }

    private boolean isShortToken(String token) {
        return token != null && token.matches("[A-Za-z0-9_-]{21}[AQgw]");
    }

    private String statusOf(CommonShareLinkVO share) {
        if ("Y".equals(share.getCanceledYn())) {
            return "SYSTEM_EXPIRED".equals(share.getCanceledBy()) ? "EXPIRED" : "CANCELED";
        }
        if (share.getExpiresAt() != null && !now().before(share.getExpiresAt())) {
            return "EXPIRED";
        }
        return "ACTIVE";
    }
}
