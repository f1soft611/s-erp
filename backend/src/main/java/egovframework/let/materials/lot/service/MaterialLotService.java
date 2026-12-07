package egovframework.let.materials.lot.service;

import java.time.LocalDate;

import egovframework.let.materials.lot.domain.model.MaterialLotVO;

/**
 * 품목 LOT 채번 공통 서비스. 입고(MI) 등 업무 서비스가 자신의 트랜잭션 안에서 호출한다.
 * 상세 규칙: docs/spec/20261202/20261202_014_품목LOT채번_상세사양서.md
 * @author S-ERP
 * @since 2026.12.02
 * @version 1.0
 */
public interface MaterialLotService {

    /**
     * 품목 LOT를 발급한다.
     * <ul>
     * <li>LOT 관리품목(lot_management_at=Y): 호출마다 새 LOT. 약어 + 입고년4 + 월1 + 일1 + 36진수 순번4</li>
     * <li>미관리 품목: X + 품목코드. 품목당 최초 1회만 만들고 이후 같은 LOT를 돌려준다</li>
     * </ul>
     *
     * @param tenantId      테넌트 ID(필수)
     * @param materialId    품목 ID(필수)
     * @param manufactureDt 제조일(선택, 입고일 이후 불가)
     * @param receiptDt     입고일(필수)
     * @param receiverId    입고자 로그인 ID(필수, 100자 이하)
     * @return 발급된 LOT
     * @throws org.springframework.web.server.ResponseStatusException 400 입력 오류, 404 품목 없음, 409 약어 없음·순번 초과·번호 충돌
     */
    default MaterialLotVO issueLot(Long tenantId, Long materialId, LocalDate manufactureDt, LocalDate receiptDt,
            String receiverId) throws Exception {
        return issueLot(tenantId, materialId, manufactureDt, null, receiptDt, receiverId);
    }

    /**
     * 소비기한을 직접 받는 LOT 발급. 관리품목 LOT의 소비기한은 입력값이 있으면 그 값, 없으면 품목 소비기한 기준으로
     * 제조일에서 계산한 값이다. 미관리 품목의 고정 LOT는 날짜를 갖지 않는다.
     *
     * @param expireDt 소비기한(선택, 제조일 이전 불가)
     */
    MaterialLotVO issueLot(Long tenantId, Long materialId, LocalDate manufactureDt, LocalDate expireDt,
            LocalDate receiptDt, String receiverId) throws Exception;

    /**
     * 관리품목 LOT의 제조일·소비기한을 입고 문서 수정 값으로 맞춘다. 미관리 품목의 공유 고정 LOT는 바꾸지 않는다.
     * 값이 같아도 호출할 수 있다.
     */
    void syncManagedLotDates(Long tenantId, String lotNo, LocalDate manufactureDt, LocalDate expireDt,
            String actorId) throws Exception;
}
