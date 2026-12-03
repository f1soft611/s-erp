package egovframework.let.system.history.change.service.impl;

import java.time.ZoneId;
import java.util.Collections;
import java.util.Date;
import java.util.List;
import java.util.concurrent.Callable;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.TransactionCallbackWithoutResult;
import org.springframework.transaction.support.TransactionTemplate;

import com.fasterxml.jackson.databind.JsonNode;

import egovframework.let.system.history.change.domain.model.SystemChangeHistoryRowVO;
import egovframework.let.system.history.change.domain.model.SystemChangeHistorySearchVO;
import egovframework.let.system.history.change.domain.model.SystemChangeHistoryVO;
import egovframework.let.system.history.change.domain.repository.SystemChangeHistoryDAO;
import egovframework.let.system.history.change.service.ChangeDoc;
import egovframework.let.system.history.change.service.SystemChangeHistoryService;

/**
 * 업무 변경 이력 서비스 구현. 기록 실패가 업무 저장을 막지 않도록 모든 예외를 삼키고 ERROR 로그만 남긴다.
 * 기록은 NESTED(savepoint) 트랜잭션으로 실행한다.
 * @author S-ERP
 * @since 2026.12.01
 * @version 1.0
 */
@Service("systemChangeHistoryService")
public class SystemChangeHistoryServiceImpl implements SystemChangeHistoryService {

    private static final Logger LOGGER = LoggerFactory.getLogger(SystemChangeHistoryServiceImpl.class);

    private static final int DEFAULT_SIZE = 20;
    private static final int MAX_SIZE = 50;
    private static final int MAX_SNAPSHOT_BYTES = 512 * 1024;
    private static final int DOC_NO_LENGTH = 50;
    private static final int CHANGED_BY_LENGTH = 100;

    private static final String CREATE = "CREATE";
    private static final String UPDATE = "UPDATE";
    private static final String DELETE = "DELETE";

    private final SystemChangeHistoryDAO dao;
    private final TransactionTemplate nestedTransaction;
    private final ChangeSnapshotSerializer serializer = new ChangeSnapshotSerializer();

    private final SystemCommentWriter commentWriter;

    public SystemChangeHistoryServiceImpl(SystemChangeHistoryDAO dao, PlatformTransactionManager transactionManager) {
        this(dao, transactionManager, null);
    }

    @Autowired
    public SystemChangeHistoryServiceImpl(SystemChangeHistoryDAO dao, PlatformTransactionManager transactionManager,
            SystemCommentWriter commentWriter) {
        this.dao = dao;
        this.commentWriter = commentWriter;
        this.nestedTransaction = new TransactionTemplate(transactionManager);
        this.nestedTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_NESTED);
    }

    @Override
    public void recordCreate(ChangeDoc doc, Long tenantId, String userId, Long docId, String docNo, Object after) {
        write(doc, tenantId, userId, docId, docNo, CREATE, null, after);
    }

    @Override
    public void recordCreateWithSnapshot(final ChangeDoc doc, final Long tenantId, final String userId,
            final Long docId, final String docNo, final Callable<Object> snapshot) {
        try {
            if (doc == null || tenantId == null || docId == null || snapshot == null) {
                LOGGER.error("업무 변경 이력 기록 건너뜀: 필수값 누락 doc={}, docId={}, action={}", doc, docId, CREATE);
                return;
            }
            nestedTransaction.execute(new TransactionCallbackWithoutResult() {
                @Override
                protected void doInTransactionWithoutResult(TransactionStatus status) {
                    try {
                        recordCreate(doc, tenantId, userId, docId, docNo, snapshot.call());
                    } catch (Exception e) {
                        throw new IllegalStateException(e);
                    }
                }
            });
        } catch (Exception e) {
            LOGGER.error("업무 변경 이력 기록 실패: doc={}, docId={}, action={}, cause={}", doc, docId, CREATE,
                    e.getClass().getSimpleName());
        }
    }

    @Override
    public void recordUpdate(ChangeDoc doc, Long tenantId, String userId, Long docId, String docNo, Object before,
            Object after) {
        write(doc, tenantId, userId, docId, docNo, UPDATE, before, after);
    }

    @Override
    public void recordDelete(ChangeDoc doc, Long tenantId, String userId, Long docId, String docNo, Object before) {
        write(doc, tenantId, userId, docId, docNo, DELETE, before, null, true);
    }

    @Override
    public void recordDeleteWithoutSystemComment(ChangeDoc doc, Long tenantId, String userId, Long docId,
            String docNo, Object before) {
        write(doc, tenantId, userId, docId, docNo, DELETE, before, null, false);
    }

    private void write(ChangeDoc doc, Long tenantId, String userId, Long docId, String docNo, String action,
            Object before, Object after) {
        write(doc, tenantId, userId, docId, docNo, action, before, after, true);
    }

    private void write(ChangeDoc doc, Long tenantId, String userId, Long docId, String docNo, String action,
            Object before, Object after, boolean writeComment) {
        try {
            if (doc == null || tenantId == null || docId == null) {
                LOGGER.error("업무 변경 이력 기록 건너뜀: 필수값 누락 doc={}, docId={}, action={}", doc, docId, action);
                return;
            }
            boolean needBefore = UPDATE.equals(action) || DELETE.equals(action);
            boolean needAfter = UPDATE.equals(action) || CREATE.equals(action);
            if ((needBefore && before == null) || (needAfter && after == null)) {
                LOGGER.error("업무 변경 이력 기록 건너뜀: 스냅샷 누락 doc={}, docId={}, action={}", doc, docId, action);
                return;
            }
            JsonNode beforeTree = needBefore ? serializer.toTree(before) : null;
            JsonNode afterTree = needAfter ? serializer.toTree(after) : null;
            if (UPDATE.equals(action) && serializer.sameIgnoringAudit(beforeTree, afterTree)) {
                return;
            }
            String beforeJson = beforeTree == null ? null : serializer.toJson(beforeTree);
            String afterJson = afterTree == null ? null : serializer.toJson(afterTree);
            if (tooLarge(beforeJson) || tooLarge(afterJson)) {
                LOGGER.error("업무 변경 이력 기록 건너뜀: 스냅샷 크기 초과 doc={}, docId={}, action={}", doc, docId, action);
                return;
            }

            final SystemChangeHistoryVO vo = new SystemChangeHistoryVO();
            vo.setTenantId(tenantId);
            vo.setModuleCd(doc.getModuleCd());
            vo.setDocType(doc.name());
            vo.setDocId(docId);
            vo.setDocNo(truncate(docNo, DOC_NO_LENGTH));
            vo.setActionCd(action);
            vo.setBeforeSnapshot(beforeJson);
            vo.setAfterSnapshot(afterJson);
            vo.setChangedBy(truncate(userId, CHANGED_BY_LENGTH));
            insertInSavepoint(vo);
            if (writeComment) {
                writeSystemComment(doc, tenantId, userId, docId, docNo, action);
            }
        } catch (Exception e) {
            // 스냅샷 내용과 DB 메시지(행 상세 포함)는 로그에 남기지 않고 예외 종류만 남긴다.
            LOGGER.error("업무 변경 이력 기록 실패: doc={}, docId={}, action={}, cause={}", doc, docId, action,
                    e.getClass().getSimpleName());
        }
    }

    /** 이력 insert 와 별도의 savepoint 로 SYSTEM 댓글을 남긴다. 실패해도 이력 행과 업무 저장은 유지된다. */
    private void writeSystemComment(final ChangeDoc doc, final Long tenantId, final String userId, final Long docId,
            final String docNo, final String action) {
        if (commentWriter == null || !commentWriter.supports(doc)) {
            return;
        }
        try {
            nestedTransaction.execute(new TransactionCallbackWithoutResult() {
                @Override
                protected void doInTransactionWithoutResult(TransactionStatus status) {
                    try {
                        commentWriter.record(doc, tenantId, userId, docId, docNo, action);
                    } catch (RuntimeException e) {
                        throw e;
                    } catch (Exception e) {
                        throw new IllegalStateException(e);
                    }
                }
            });
        } catch (Exception e) {
            LOGGER.error("업무 변경 시스템 댓글 기록 실패: doc={}, docId={}, action={}, cause={}", doc, docId, action,
                    e.getClass().getSimpleName());
        }
    }

    private void insertInSavepoint(final SystemChangeHistoryVO vo) {
        nestedTransaction.execute(new TransactionCallbackWithoutResult() {
            @Override
            protected void doInTransactionWithoutResult(TransactionStatus status) {
                try {
                    dao.insert(vo);
                } catch (RuntimeException e) {
                    throw e;
                } catch (Exception e) {
                    throw new IllegalStateException(e);
                }
            }
        });
    }

    @Override
    public ChangeHistoryPage search(SystemChangeHistorySearchVO search) throws Exception {
        if (search.getTenantId() == null) {
            throw new IllegalArgumentException("tenantId is required");
        }
        ZoneId zone = ZoneId.systemDefault();
        SystemChangeHistorySearchVO query = baseQuery(search);
        query.setFrom(search.getFrom());
        query.setTo(search.getTo());
        query.setModuleCd(search.getModuleCd());
        query.setDocType(search.getDocType());
        query.setActionCd(search.getActionCd());
        query.setKeyword(search.getKeyword());
        query.setUnpaged(search.isUnpaged());
        query.setRecentOnly(search.isRecentOnly());
        query.setFromAt(Date.from(search.getFrom().atStartOfDay(zone).toInstant()));
        // 종료일은 그날 끝까지 포함하므로 다음 날 0시 미만으로 조회한다.
        query.setToBeforeAt(Date.from(search.getTo().plusDays(1).atStartOfDay(zone).toInstant()));
        query.setKeywordLike(escapeLike(search.getKeyword()));

        long total = dao.selectCount(query);
        if (total == 0L) {
            return new ChangeHistoryPage(Collections.<SystemChangeHistoryRowVO>emptyList(), 0L);
        }
        return new ChangeHistoryPage(label(dao.selectList(query)), total);
    }

    @Override
    public ChangeHistoryPage searchByDocument(SystemChangeHistorySearchVO search) throws Exception {
        if (search.getTenantId() == null) {
            throw new IllegalArgumentException("tenantId is required");
        }
        if (search.getDocType() == null || search.getDocId() == null) {
            throw new IllegalArgumentException("docType and docId are required");
        }
        SystemChangeHistorySearchVO query = baseQuery(search);
        query.setDocType(search.getDocType());
        query.setDocId(search.getDocId());

        long total = dao.selectDocumentCount(query);
        if (total == 0L) {
            return new ChangeHistoryPage(Collections.<SystemChangeHistoryRowVO>emptyList(), 0L);
        }
        return new ChangeHistoryPage(label(dao.selectDocumentList(query)), total);
    }

    private static SystemChangeHistorySearchVO baseQuery(SystemChangeHistorySearchVO search) {
        SystemChangeHistorySearchVO query = new SystemChangeHistorySearchVO();
        query.setTenantId(search.getTenantId());
        query.setPage(search.getPage() < 1 ? 1 : search.getPage());
        query.setSize(search.getSize() < 1 ? DEFAULT_SIZE : Math.min(search.getSize(), MAX_SIZE));
        long offset = ((long) query.getPage() - 1L) * query.getSize();
        query.setOffset((int) Math.min(offset, (long) Integer.MAX_VALUE));
        return query;
    }

    /** 문서 종류 표시명을 채운다. 등록부에 없는 과거 종류는 docType 을 그대로 쓴다. */
    private static List<SystemChangeHistoryRowVO> label(List<SystemChangeHistoryRowVO> rows) {
        for (SystemChangeHistoryRowVO row : rows) {
            ChangeDoc doc = ChangeDoc.fromName(row.getDocType());
            row.setDocTypeNm(doc == null ? row.getDocType() : doc.getLabel());
        }
        return rows;
    }

    /** LIKE 와일드카드(%, _)와 이스케이프 문자(\)를 문자 그대로 비교하도록 이스케이프한다. */
    private static String escapeLike(String keyword) {
        if (keyword == null || keyword.trim().isEmpty()) {
            return null;
        }
        return keyword.trim().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private static boolean tooLarge(String json) {
        return json != null && json.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > MAX_SNAPSHOT_BYTES;
    }

    private static String truncate(String value, int max) {
        if (value == null || value.length() <= max) {
            return value;
        }
        return value.substring(0, max);
    }
}
