package egovframework.let.sales.order.create.service;

import java.time.LocalDate;

import egovframework.let.sales.order.create.domain.model.SalesOrderCreateRequestVO;
import egovframework.let.sales.order.create.domain.model.SalesOrderVO;
import egovframework.let.sales.order.create.domain.model.SalesUnitPriceVO;

/**
 * 수주 업무 처리를 위한 서비스 인터페이스.
 *
 * @author S-ERP
 * @since 2026.10.27
 * @version 1.0
 */
public interface SalesOrderService {

    /**
     * 요청을 검증하고 수주 헤더와 상세를 등록한다.
     *
     * @param tenantId 인증된 사용자의 테넌트 ID
     * @param userId 인증된 사용자의 ID
     * @param payload 수주 등록 요청
     * @return 저장된 수주 정보
     * @throws Exception 검증 또는 저장 중 발생한 예외
     */
    SalesOrderVO createOrder(Long tenantId, String userId, SalesOrderCreateRequestVO payload) throws Exception;

    /**
     * 테넌트 범위의 수주 헤더와 상세를 조회하고 로그인 사용자의 작성자 여부를 설정한다.
     *
     * @param tenantId 인증된 사용자의 테넌트 ID
     * @param userId 인증된 사용자의 ID (작성자 여부 판단)
     * @param salesOrderId 수주 ID
     * @return 수주 정보 (거래처/품목 코드와 명, 작성자 정보 포함)
     * @throws Exception 조회 중 발생한 예외 (없으면 404)
     */
    SalesOrderVO getOrder(Long tenantId, String userId, Long salesOrderId) throws Exception;

    /**
     * 수정 가능한 수주의 헤더를 갱신하고 상세를 요청 내용으로 재등록한다.
     *
     * @param tenantId 인증된 사용자의 테넌트 ID
     * @param userId 인증된 사용자의 ID
     * @param salesOrderId 수주 ID
     * @param payload 수주 수정 요청
     * @return 재조회한 수주 정보
     * @throws Exception 검증 또는 저장 중 발생한 예외 (출하 진행/상태 변경 시 409)
     */
    SalesOrderVO updateOrder(Long tenantId, String userId, Long salesOrderId,
            SalesOrderCreateRequestVO payload) throws Exception;

    /**
     * 수정 가능한 수주를 미사용 처리(소프트 삭제)한다.
     *
     * @param tenantId 인증된 사용자의 테넌트 ID
     * @param userId 인증된 사용자의 ID
     * @param salesOrderId 수주 ID
     * @throws Exception 삭제 중 발생한 예외 (출하 진행/상태 변경 시 409)
     */
    void deleteOrder(Long tenantId, String userId, Long salesOrderId) throws Exception;

    /**
     * 단가관리에서 품목·거래처·기준일에 유효한 매출 단가 1건을 조회한다. 거래구분은 매출로 고정한다.
     *
     * @param tenantId 인증된 사용자의 테넌트 ID
     * @param materialId 품목 ID
     * @param customerId 거래처 ID
     * @param baseDt 기준일(null이면 오늘)
     * @return 유효한 매출 단가, 없으면 null
     * @throws Exception 품목 또는 거래처가 없으면 400
     */
    SalesUnitPriceVO findDefaultUnitPrice(Long tenantId, Long materialId, Long customerId, LocalDate baseDt)
            throws Exception;
}
