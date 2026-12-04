package egovframework.let.materials.lot.service;

import java.time.LocalDate;

import egovframework.let.materials.lot.domain.model.MaterialLotVO;

/**
 * 품목 LOT 채번 공통 서비스. 입고(MI) 등 업무 서비스가 자신의 트랜잭션 안에서 호출한다.
 * 상세 규칙: docs/spec/20261202/20261202_002_품목LOT채번_상세사양서.md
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
    MaterialLotVO issueLot(Long tenantId, Long materialId, LocalDate manufactureDt, LocalDate receiptDt,
            String receiverId) throws Exception;
}
