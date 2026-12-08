package egovframework.com.common.service;

/**
 * 공통 첨부파일의 업무 문서(소유 유형) 단위 접근 확인.
 * 현재 SALES_ORDER 소유 유형만 검사하며 다른 소유 유형은 검사하지 않는다.
 * @author S-ERP
 * @since 2026.12.08
 * @version 1.0
 */
public interface DocumentFileAccessService {

    /**
     * 소유 유형이 검사 대상이면 문서 존재(테넌트 범위)와 쓰기 가능 상태를 확인한다.
     * 문서 없음 404, 쓰기(업로드/삭제) 시 허용되지 않는 상태 409.
     *
     * @param tenantId 로그인 사용자의 테넌트 ID
     * @param ownerType 첨부 소유 유형
     * @param ownerId 첨부 소유 문서 ID
     * @param write 업로드/삭제 여부 (목록/다운로드는 false)
     */
    void requireFileAccess(Long tenantId, String ownerType, Long ownerId, boolean write) throws Exception;
}
