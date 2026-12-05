package egovframework.let.sales.order.status.service;

import java.util.Collection;

/**
 * 수주 라인 진행상태 재계산 서비스. 출하계획·출하·거래명세서·매출마감 쓰기가 성공한 뒤
 * 같은 트랜잭션에서 호출한다.
 */
public interface SalesLineStatusService {

    /**
     * 대상 수주의 모든 라인 상태를 다시 계산해 저장하고, 수주등록/출하완료 헤더 상태를 라인에서 유도한다.
     * 취소·생산 상태 헤더는 변경하지 않는다. 빈 입력은 무시한다.
     *
     * @param tenantId 테넌트 ID
     * @param userId 처리 사용자
     * @param salesOrderIds 영향받은 수주 ID(null 요소는 무시, 중복 허용)
     * @throws Exception 처리 중 발생한 예외
     */
    void recalculate(Long tenantId, String userId, Collection<Long> salesOrderIds) throws Exception;
}
