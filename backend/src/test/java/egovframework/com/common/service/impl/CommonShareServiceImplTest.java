package egovframework.com.common.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.catchThrowable;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;

import egovframework.com.common.domain.model.CommonShareLinkVO;
import egovframework.com.common.domain.repository.CommonShareDAO;
import egovframework.com.common.service.CommonShareService;
import egovframework.com.common.service.CommonShareService.CreatedShare;
import egovframework.com.common.service.CommonShareService.ShareMeta;
import egovframework.com.common.service.ShareAccessException;
import egovframework.com.common.service.ShareConflictException;
import egovframework.com.common.service.ShareCredentialGenerator;
import egovframework.com.common.service.ShareUnavailableException;

class CommonShareServiceImplTest {

    private static final long DAY_MS = 24L * 60 * 60 * 1000;

    static class MutableClock extends Clock {
        Instant now = Instant.parse("2026-11-30T00:00:00Z");

        @Override
        public ZoneId getZone() {
            return ZoneId.of("UTC");
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }

    static class FakeDao extends CommonShareDAO {
        final Map<Long, CommonShareLinkVO> rows = new LinkedHashMap<Long, CommonShareLinkVO>();
        final List<String> events = new ArrayList<String>();
        long seq = 0;
        int tokenCollisions;

        @Override
        public Long insertShare(CommonShareLinkVO vo) {
            if (tokenCollisions > 0) {
                tokenCollisions--;
                return null;
            }
            vo.setShareId(++seq);
            rows.put(vo.getShareId(), vo);
            return vo.getShareId();
        }

        @Override
        public CommonShareLinkVO selectShareByToken(String token) {
            for (CommonShareLinkVO vo : rows.values()) {
                if (vo.getShareToken().equals(token)) {
                    return vo;
                }
            }
            return null;
        }

        @Override
        public CommonShareLinkVO selectShareById(Long tenantId, Long shareId) {
            CommonShareLinkVO vo = rows.get(shareId);
            return vo != null && vo.getTenantId().equals(tenantId) ? vo : null;
        }

        @Override
        public List<CommonShareLinkVO> selectShareListByDocument(Long tenantId, String docType, Long docRefId) {
            List<CommonShareLinkVO> out = new ArrayList<CommonShareLinkVO>();
            for (CommonShareLinkVO vo : rows.values()) {
                if (vo.getTenantId().equals(tenantId) && vo.getDocType().equals(docType)
                        && docRefId.equals(vo.getDocRefId())) {
                    out.add(vo);
                }
            }
            return out;
        }

        @Override
        public int closeExpiredShares(Long tenantId, String docType, Long docRefId, Date now) {
            int closed = 0;
            for (CommonShareLinkVO vo : rows.values()) {
                if (vo.getTenantId().equals(tenantId) && vo.getDocType().equals(docType)
                        && docRefId.equals(vo.getDocRefId()) && !"Y".equals(vo.getCanceledYn())
                        && !vo.getExpiresAt().after(now)) {
                    vo.setCanceledYn("Y");
                    vo.setCanceledBy("SYSTEM_EXPIRED");
                    closed++;
                }
            }
            return closed;
        }

        @Override
        public int countActiveShares(Long tenantId, String docType, Long docRefId, Date now) {
            int active = 0;
            for (CommonShareLinkVO vo : rows.values()) {
                if (vo.getTenantId().equals(tenantId) && vo.getDocType().equals(docType)
                        && docRefId.equals(vo.getDocRefId()) && !"Y".equals(vo.getCanceledYn())
                        && vo.getExpiresAt().after(now)) {
                    active++;
                }
            }
            return active;
        }

        @Override
        public int cancelShare(Long tenantId, Long shareId, String canceledBy) {
            CommonShareLinkVO vo = selectShareById(tenantId, shareId);
            if (vo == null) {
                return 0;
            }
            vo.setCanceledYn("Y");
            vo.setCanceledBy(canceledBy);
            return 1;
        }

        @Override
        public int reserveAttempt(Long shareId, int maxFail, Date now, Date lockedUntil) {
            // 매퍼의 단일 UPDATE와 같은 규칙: 잠금 중이면 예약 불가, 잠금이 풀렸으면 1부터 다시 센다.
            CommonShareLinkVO vo = rows.get(shareId);
            Date locked = vo.getLockedUntil();
            boolean expired = locked != null && !locked.after(now);
            if (locked != null && !expired) {
                return 0;
            }
            int next = expired ? 1 : vo.getFailCount() + 1;
            vo.setFailCount(next);
            if (next >= maxFail) {
                vo.setLockedUntil(lockedUntil);
            } else if (expired) {
                vo.setLockedUntil(null);
            }
            return next;
        }

        @Override
        public void resetFailures(Long shareId) {
            CommonShareLinkVO vo = rows.get(shareId);
            vo.setFailCount(0);
            vo.setLockedUntil(null);
        }

        @Override
        public void insertAccessLog(Long shareId, String eventCd, String ip, String userAgent) {
            events.add(eventCd);
        }
    }

    private FakeDao dao;
    private MutableClock clock;
    private CommonShareService service;
    private final ShareCredentialGenerator generator = new ShareCredentialGenerator();

    @BeforeEach
    void setUp() {
        dao = new FakeDao();
        clock = new MutableClock();
        service = new CommonShareServiceImpl(dao, generator, clock, 7, 5, 10, 1048576);
    }

    private long nextDocRef = 10L;

    /** 호출마다 다른 문서로 공유를 만든다(문서당 유효 공유는 하나뿐이므로). */
    private CreatedShare create() throws Exception {
        return createFor(nextDocRef++);
    }

    private CreatedShare createFor(long docRefId) throws Exception {
        return service.create(1L, "user1", "SALES_STATEMENT", docRefId, "거래명세서 TS-1", "{\"a\":1}");
    }

    @Test
    void createReturnsCodeOnceAndStoresOnlyHash() throws Exception {
        CreatedShare created = create();
        CommonShareLinkVO row = dao.rows.get(created.getShareId());

        assertThat(created.getToken()).matches("[A-Za-z0-9_-]{21}[AQgw]");
        assertThat(created.getCode()).hasSize(8);
        assertThat(row.getCodeHash()).doesNotContain(created.getCode());
        assertThat(row.getCodeSalt()).isNotBlank();
        assertThat(created.getExpiresAt().getTime()).isEqualTo(clock.instant().toEpochMilli() + 7 * DAY_MS);
        assertThat(row.getCreatedBy()).isEqualTo("user1");
    }

    @Test
    void createRetriesAfterTokenCollision() throws Exception {
        dao.tokenCollisions = 1;
        CreatedShare created = create();
        assertThat(dao.rows).hasSize(1);
        assertThat(dao.tokenCollisions).isZero();
        assertThat(created.getToken()).matches("[A-Za-z0-9_-]{21}[AQgw]");
    }

    @Test
    void legacyExternalTokensAreUnavailableEvenWhenTheyExist() throws Exception {
        CreatedShare created = create();
        CommonShareLinkVO row = dao.rows.get(created.getShareId());
        row.setShareToken(new String(new char[43]).replace('\0', 'A'));

        assertThat(service.findMeta(row.getShareToken(), "ip", "ua").isAvailable()).isFalse();
        assertThatThrownBy(() -> service.requireOwnedShareWithCode(1L, "user1", created.getShareId(), created.getCode()))
                .isInstanceOf(ShareUnavailableException.class);
        assertThatThrownBy(() -> service.verify(row.getShareToken(), created.getCode(), "ip", "ua"))
                .isInstanceOf(ShareAccessException.class);
    }

    @Test
    void createAcceptsThePurchaseOrderDocTypeAndKeepsSharesPerDocType() throws Exception {
        CreatedShare order = service.create(1L, "user1", "PURCHASE_ORDER", 10L, "발주서 PO-1", "{\"a\":1}");
        CommonShareLinkVO row = dao.rows.get(order.getShareId());

        assertThat(row.getDocType()).isEqualTo("PURCHASE_ORDER");
        assertThat(row.getDocRefId()).isEqualTo(10L);
        // 같은 문서 번호라도 문서 종류가 다르면 서로 다른 문서이므로 중복 공유가 아니다.
        assertThat(createFor(10L).getShareId()).isNotEqualTo(order.getShareId());
        assertThatThrownBy(() -> service.create(1L, "user1", "PURCHASE_ORDER", 10L, "발주서 PO-1", "{\"a\":1}"))
                .isInstanceOf(ShareConflictException.class);
    }

    @Test
    void createRejectsOversizedPayloadUnknownDocTypeAndBlankPayload() {
        StringBuilder big = new StringBuilder("{\"x\":\"");
        for (int i = 0; i < 1048577; i++) {
            big.append('a');
        }
        big.append("\"}");
        String bigPayload = big.toString();

        assertThatThrownBy(() -> service.create(1L, "u", "SALES_STATEMENT", 1L, "t", bigPayload))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.create(1L, "u", "UNKNOWN", 1L, "t", "{}"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.create(1L, "u", "SALES_STATEMENT", 1L, "t", " "))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void verifyWithCorrectCodeReturnsPayloadAndLogsCodeOk() throws Exception {
        CreatedShare created = create();
        String payload = service.verify(created.getToken(), created.getCode().toLowerCase(), "1.1.1.1", "ua");

        assertThat(payload).isEqualTo("{\"a\":1}");
        assertThat(dao.events).containsExactly("CODE_OK");
    }

    @Test
    void verifyDistinguishesKnownShareFailuresAndKeepsUnknownGeneric() throws Exception {
        CreatedShare canceled = create();
        service.cancel(1L, "user1", canceled.getShareId());
        CreatedShare wrong = create();
        CreatedShare expired = create();
        // 먼저 만든 것들은 만료 시각을 지나게 하고, 오입력 공유는 새로 만들어 만료 전 상태로 둔다
        clock.now = clock.now.plusMillis(7 * DAY_MS);
        CreatedShare fresh = create();

        String[][] cases = {
            {"no-such-token", "ABCD2345"},
            {canceled.getToken(), canceled.getCode()},
            {expired.getToken(), expired.getCode()},
            {fresh.getToken(), "WRONG234"},
        };
        String[] reasons = {"UNAVAILABLE", "CANCELED", "EXPIRED", "CODE_INVALID"};
        int index = 0;
        for (String[] c : cases) {
            Throwable t = catchThrowable(() -> service.verify(c[0], c[1], "ip", "ua"));
            assertThat(t).isInstanceOf(ShareAccessException.class);
            assertThat(t.getMessage()).isEqualTo(reasons[index++]);
        }
        assertThat(wrong.getShareId()).isNotNull();
    }

    @Test
    void verifyLocksAfterFiveWrongCodesEvenIfNextCodeIsCorrect() throws Exception {
        CreatedShare created = create();
        for (int i = 0; i < 4; i++) {
            assertThatThrownBy(() -> service.verify(created.getToken(), "WRONG234", "ip", "ua"))
                    .isInstanceOf(ShareAccessException.class).hasMessage("CODE_INVALID");
        }
        assertThatThrownBy(() -> service.verify(created.getToken(), "WRONG234", "ip", "ua"))
                .isInstanceOf(ShareAccessException.class).hasMessage("LOCKED");
        assertThatThrownBy(() -> service.verify(created.getToken(), created.getCode(), "ip", "ua"))
                .isInstanceOf(ShareAccessException.class).hasMessage("LOCKED");

        clock.now = clock.now.plusSeconds(10 * 60 + 1);
        assertThat(service.verify(created.getToken(), created.getCode(), "ip", "ua")).isEqualTo("{\"a\":1}");
    }

    @Test
    void attemptsAreReservedBeforeComparingSoCorrectCodeStillCountsAndResetsOnSuccess() throws Exception {
        CreatedShare created = create();
        for (int i = 0; i < 4; i++) {
            assertThatThrownBy(() -> service.verify(created.getToken(), "WRONG234", "ip", "ua"))
                    .isInstanceOf(ShareAccessException.class);
        }
        assertThat(dao.rows.get(created.getShareId()).getFailCount()).isEqualTo(4);

        assertThat(service.verify(created.getToken(), created.getCode(), "ip", "ua")).isEqualTo("{\"a\":1}");
        assertThat(dao.rows.get(created.getShareId()).getFailCount()).isZero();
        assertThat(dao.rows.get(created.getShareId()).getLockedUntil()).isNull();
    }

    @Test
    void afterTheLockExpiresTheFailureCountRestartsFromOne() throws Exception {
        CreatedShare created = create();
        for (int i = 0; i < 5; i++) {
            assertThatThrownBy(() -> service.verify(created.getToken(), "WRONG234", "ip", "ua"))
                    .isInstanceOf(ShareAccessException.class);
        }
        clock.now = clock.now.plusSeconds(10 * 60 + 1);
        assertThatThrownBy(() -> service.verify(created.getToken(), "WRONG234", "ip", "ua"))
                .isInstanceOf(ShareAccessException.class);

        CommonShareLinkVO row = dao.rows.get(created.getShareId());
        assertThat(row.getFailCount()).isEqualTo(1);
        assertThat(row.getLockedUntil()).isNull();
    }

    @Test
    void verifyAtExactExpiryIsRejected() throws Exception {
        CreatedShare created = create();
        clock.now = clock.now.plusMillis(7 * DAY_MS);
        assertThatThrownBy(() -> service.verify(created.getToken(), created.getCode(), "ip", "ua"))
                .isInstanceOf(ShareAccessException.class);
    }

    @Test
    void cancelByOtherUserIsDeniedAndCancelMakesVerifyFail() throws Exception {
        CreatedShare created = create();
        assertThatThrownBy(() -> service.cancel(1L, "other", created.getShareId()))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> service.cancel(2L, "user1", created.getShareId()))
                .isInstanceOf(IllegalArgumentException.class);

        service.cancel(1L, "user1", created.getShareId());
        assertThatThrownBy(() -> service.verify(created.getToken(), created.getCode(), "ip", "ua"))
                .isInstanceOf(ShareAccessException.class);
    }

    @Test
    void findMetaForUnknownTokenIsUnavailableNotError() throws Exception {
        ShareMeta meta = service.findMeta("nope", "ip", "ua");
        assertThat(meta.isAvailable()).isFalse();
        assertThat(meta.getStatus()).isNull();

        CreatedShare created = create();
        ShareMeta ok = service.findMeta(created.getToken(), "ip", "ua");
        assertThat(ok.isAvailable()).isTrue();
        assertThat(ok.getDocType()).isEqualTo("SALES_STATEMENT");
        assertThat(dao.events).containsExactly("LINK_OPEN");
    }

    @Test
    void unavailableMetaReportsStatusWithoutDocumentDetails() throws Exception {
        CreatedShare canceled = create();
        CreatedShare expired = create();
        service.cancel(1L, "user1", canceled.getShareId());
        clock.now = clock.now.plusMillis(7 * DAY_MS);

        ShareMeta canceledMeta = service.findMeta(canceled.getToken(), "ip", "ua");
        ShareMeta expiredMeta = service.findMeta(expired.getToken(), "ip", "ua");
        assertThat(canceledMeta.getStatus()).isEqualTo("CANCELED");
        assertThat(expiredMeta.getStatus()).isEqualTo("EXPIRED");
        for (ShareMeta meta : new ShareMeta[] { canceledMeta, expiredMeta }) {
            assertThat(meta.isAvailable()).isFalse();
            assertThat(meta.getDocTitle()).isNull();
            assertThat(meta.getDocType()).isNull();
        }
    }

    @Test
    void listByDocumentComputesStatusScopedToTenant() throws Exception {
        CreatedShare first = createFor(10L);
        service.cancel(1L, "user1", first.getShareId());
        createFor(10L);

        List<CommonShareLinkVO> list = service.listByDocument(1L, "SALES_STATEMENT", 10L);
        assertThat(list).extracting(CommonShareLinkVO::getStatus).containsExactlyInAnyOrder("CANCELED", "ACTIVE");
        assertThat(service.listByDocument(2L, "SALES_STATEMENT", 10L)).isEmpty();
    }

    @Test
    void aSecondActiveShareForTheSameDocumentIsRejectedUntilTheFirstIsCanceled() throws Exception {
        CreatedShare first = createFor(10L);

        assertThatThrownBy(() -> createFor(10L)).isInstanceOf(ShareConflictException.class)
                .hasMessageContaining("취소한 뒤");
        assertThat(dao.rows).hasSize(1);

        service.cancel(1L, "user1", first.getShareId());
        assertThat(createFor(10L).getShareId()).isNotEqualTo(first.getShareId());
    }

    @Test
    void anExpiredShareIsClosedAutomaticallyAndDoesNotBlockANewOne() throws Exception {
        CreatedShare old = createFor(10L);
        clock.now = clock.now.plusMillis(7 * DAY_MS);

        CreatedShare fresh = createFor(10L);

        assertThat(fresh.getShareId()).isNotEqualTo(old.getShareId());
        List<CommonShareLinkVO> list = service.listByDocument(1L, "SALES_STATEMENT", 10L);
        assertThat(list).extracting(CommonShareLinkVO::getStatus).containsExactlyInAnyOrder("EXPIRED", "ACTIVE");
    }

    @Test
    void otherDocumentsAndOtherTenantsAreNotBlockedByAnActiveShare() throws Exception {
        createFor(10L);

        assertThat(createFor(11L)).isNotNull();
        assertThat(service.create(2L, "user2", "SALES_STATEMENT", 10L, "거래명세서 TS-1", "{}")).isNotNull();
    }

    @Test
    void requireOwnedShareWithCodeChecksOwnerAndCode() throws Exception {
        CreatedShare created = create();
        assertThat(service.requireOwnedShareWithCode(1L, "user1", created.getShareId(), created.getCode()).getDocTitle())
                .isEqualTo("거래명세서 TS-1");
        assertThatThrownBy(() -> service.requireOwnedShareWithCode(1L, "other", created.getShareId(), created.getCode()))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> service.requireOwnedShareWithCode(1L, "user1", created.getShareId(), "WRONG234"))
                .isInstanceOf(IllegalArgumentException.class);
        service.cancel(1L, "user1", created.getShareId());
        assertThatThrownBy(() -> service.requireOwnedShareWithCode(1L, "user1", created.getShareId(), created.getCode()))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void aShareMadeInATenantDatabaseCanBeOpenedByItsMarkedToken() throws Exception {
        try (egovframework.let.system.tenants.routing.TenantDbContext.Scope scope =
                egovframework.let.system.tenants.routing.TenantDbContext.use("serp_t1111111111")) {
            CreatedShare created = create();
            String token = dao.rows.get(created.getShareId()).getShareToken();

            assertThat(token).startsWith("1~");
            assertThat(service.findMeta(token, "ip", "ua").isAvailable()).isTrue();
            assertThat(service.verify(token, created.getCode(), "ip", "ua")).isEqualTo("{\"a\":1}");
        }
    }
}
