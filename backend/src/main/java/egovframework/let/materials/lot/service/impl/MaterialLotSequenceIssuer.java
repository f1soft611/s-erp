package egovframework.let.materials.lot.service.impl;

import java.time.LocalDate;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import egovframework.let.common.idsequence.service.IdSequenceService;

/**
 * LOT 관리품목 순번 발급기.
 * <p>
 * 순번 행(tb_id_sequence)은 별도의 짧은 트랜잭션(REQUIRES_NEW)에서 증가시키고 바로 커밋한다.
 * 그래서 호출한 입고 트랜잭션이 끝날 때까지 순번 행을 잠그지 않는다. 다른 입고가 같은 약어·같은 입고일로
 * 동시에 채번해도 거의 기다리지 않는다. 대신 입고가 롤백되면 그 순번은 다시 쓰지 않는다(결번 허용).
 * </p>
 * 클래스 이름이 *Impl이 아니어서 전역 REQUIRED 트랜잭션 Advisor에 걸리지 않고, 아래 @Transactional만 적용된다.
 */
@Component("materialLotSequenceIssuer")
public class MaterialLotSequenceIssuer {

    static final String GENERATOR_KEY = "MATERIAL_LOT";

    private final IdSequenceService idSequenceService;

    public MaterialLotSequenceIssuer(IdSequenceService idSequenceService) {
        this.idSequenceService = idSequenceService;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW, rollbackFor = Exception.class)
    public Long next(Long tenantId, String abbr, LocalDate receiptDt) throws Exception {
        return idSequenceService.nextValue(GENERATOR_KEY, tenantId.toString(),
                MaterialLotNoRule.sequenceScope(abbr, receiptDt));
    }
}
