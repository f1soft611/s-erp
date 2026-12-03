package egovframework.let.system.history.change.service;

import java.util.List;
import java.util.concurrent.Callable;

import egovframework.let.system.history.change.domain.model.SystemChangeHistoryRowVO;
import egovframework.let.system.history.change.domain.model.SystemChangeHistorySearchVO;

/**
 * 업무 변경 이력 공통 서비스. 업무 서비스의 저장 메서드(@Transactional) 안에서 호출한다.
 * <p>
 * record* 메서드는 어떤 경우에도 예외를 던지지 않는다. 기록은 savepoint(NESTED)로 실행되어
 * 기록 실패가 업무 트랜잭션에 영향을 주지 않고, 업무가 롤백되면 이력도 함께 사라진다.
 * 호출을 try/catch 로 감싸거나 반환값을 확인할 필요가 없다.
 * @author S-ERP
 * @since 2026.12.01
 * @version 1.0
 */
public interface SystemChangeHistoryService {

    /** 조회 결과 한 페이지와 전체 건수 */
    class ChangeHistoryPage {
        private final List<SystemChangeHistoryRowVO> items;
        private final long total;

        public ChangeHistoryPage(List<SystemChangeHistoryRowVO> items, long total) {
            this.items = items;
            this.total = total;
        }

        public List<SystemChangeHistoryRowVO> getItems() { return items; }
        public long getTotal() { return total; }
    }

    /** 등록 이력. after(헤더+상세 객체)만 저장한다. */
    void recordCreate(ChangeDoc doc, Long tenantId, String userId, Long docId, String docNo, Object after);

    /** 등록 스냅샷 조회와 기록을 이력 savepoint 안에서 수행한다. */
    void recordCreateWithSnapshot(ChangeDoc doc, Long tenantId, String userId, Long docId, String docNo,
            Callable<Object> snapshot);

    /** 변경 이력. before 는 수정 전에 조회해 둔 객체. 직렬화한 값이 같으면(감사 필드 제외) 기록하지 않는다. */
    void recordUpdate(ChangeDoc doc, Long tenantId, String userId, Long docId, String docNo, Object before,
            Object after);

    /** 삭제 이력. before(삭제 전에 조회해 둔 객체)만 저장한다. */
    void recordDelete(ChangeDoc doc, Long tenantId, String userId, Long docId, String docNo, Object before);

    /** 시스템 댓글 없이 삭제 이력만 저장한다. */
    void recordDeleteWithoutSystemComment(ChangeDoc doc, Long tenantId, String userId, Long docId, String docNo,
            Object before);

    /** 통합 조회(기간·모듈·문서 종류·액션·검색어). 권한·입력 검증은 호출자가 끝낸 상태여야 한다. */
    ChangeHistoryPage search(SystemChangeHistorySearchVO search) throws Exception;

    /** 문서 하나의 이력 조회(search.docType, search.docId 필수). 권한·입력 검증은 호출자가 끝낸 상태여야 한다. */
    ChangeHistoryPage searchByDocument(SystemChangeHistorySearchVO search) throws Exception;
}
