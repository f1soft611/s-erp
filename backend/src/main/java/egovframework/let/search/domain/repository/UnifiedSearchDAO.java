package egovframework.let.search.domain.repository;

import java.util.Collection;
import java.util.Collections;
import java.util.List;
import java.util.Map;

import org.egovframe.rte.psl.dataaccess.EgovAbstractMapper;
import org.springframework.stereotype.Repository;

import egovframework.let.search.domain.model.BusinessDocumentRowVO;
import egovframework.let.search.domain.model.CommentMatchVO;
import egovframework.let.search.domain.model.FileRowVO;
import egovframework.let.search.domain.model.RelatedLinkVO;

/**
 * 통합검색 업무 문서 조회 DAO. params: tenantId, loginCode, userId(작업표준서 작성자 비교용 uniqId), keyword(escapeLike 적용), types, firstIndex,
 * recordCountPerPage.
 */
@Repository("unifiedSearchDAO")
public class UnifiedSearchDAO extends EgovAbstractMapper {

    @SuppressWarnings("unchecked")
    public List<BusinessDocumentRowVO> selectBusinessDocuments(Map<String, Object> params) throws Exception {
        if (isEmpty(params.get("types"))) {
            return Collections.emptyList();
        }
        return selectList("UnifiedSearchDAO.selectBusinessDocuments", params);
    }

    public Long selectBusinessDocumentCount(Map<String, Object> params) throws Exception {
        if (isEmpty(params.get("types"))) {
            return Long.valueOf(0L);
        }
        Long count = (Long) selectOne("UnifiedSearchDAO.selectBusinessDocumentCount", params);
        return count == null ? Long.valueOf(0L) : count;
    }

    /**
     * 파일 검색. params: tenantId, loginCode, userId, drafterId, participantUserId(전자결재 관련자 규칙),
     * keyword(escapeLike 적용), ownerRules(열람 가능한 부모 종류 List&lt;SearchFileParent&gt;, 비어 있으면 (a)만),
     * firstIndex, recordCountPerPage.
     */
    @SuppressWarnings("unchecked")
    public List<FileRowVO> selectFiles(Map<String, Object> params) throws Exception {
        return selectList("UnifiedSearchDAO.selectFiles", params);
    }

    public Long selectFileCount(Map<String, Object> params) throws Exception {
        return (Long) selectOne("UnifiedSearchDAO.selectFileCount", params);
    }

    /** 검색어가 일치한 USER 댓글. params: tenantId, keyword(escapeLike 적용). */
    @SuppressWarnings("unchecked")
    public List<CommentMatchVO> selectMatchedComments(Map<String, Object> params) throws Exception {
        return selectList("UnifiedSearchDAO.selectMatchedComments", params);
    }

    /** 삭제되지 않은 문서 헤더(작성자 제한 없음). params: tenantId, type(SearchDocType), ids(쉼표 구분). */
    @SuppressWarnings("unchecked")
    public List<BusinessDocumentRowVO> selectDocumentHeaders(Map<String, Object> params) throws Exception {
        return selectList("UnifiedSearchDAO.selectDocumentHeaders", params);
    }

    /** 문서 연결. params: tenantId, link(RelatedDocLink), ids(쉼표 구분), downstream(ids 가 상위 쪽인지). */
    @SuppressWarnings("unchecked")
    public List<RelatedLinkVO> selectRelatedLinks(Map<String, Object> params) throws Exception {
        return selectList("UnifiedSearchDAO.selectRelatedLinks", params);
    }

    /** LIKE 와일드카드 및 이스케이프 문자(\, %, _)를 \ 로 이스케이프한다. null 은 빈 문자열. */
    public static String escapeLike(String raw) {
        if (raw == null) {
            return "";
        }
        return raw.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private static boolean isEmpty(Object types) {
        return !(types instanceof Collection) || ((Collection<?>) types).isEmpty();
    }
}
