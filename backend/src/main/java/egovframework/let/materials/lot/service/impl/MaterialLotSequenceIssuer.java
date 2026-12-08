package egovframework.let.materials.lot.service.impl;

import java.time.LocalDate;

import org.springframework.stereotype.Component;

import egovframework.let.common.idsequence.service.IdSequenceService;

/**
 * LOT 관리품목 순번 발급기.
 * <p>
 * 순번 행(tb_id_sequence)은 채번 전용 소형 연결 풀(sequenceDataSource)에서 자동 커밋 한 문장으로 증가시킨다.
 * 그래서 호출한 입고 트랜잭션이 끝날 때까지 순번 행을 잠그지 않는다. 다른 입고가 같은 약어·같은 입고일로
 * 동시에 채번해도 거의 기다리지 않는다. 대신 입고가 롤백되면 그 순번은 다시 쓰지 않는다(결번 허용).
 * </p>
 * 업무 연결 풀을 쓰지 않으므로 업무 트랜잭션이 연결을 잡은 채 두 번째 연결을 기다리는 풀 고갈이 생기지 않는다.
 */
@Component("materialLotSequenceIssuer")
public class MaterialLotSequenceIssuer {

    static final String GENERATOR_KEY = "MATERIAL_LOT";

    private final IdSequenceService idSequenceService;

    public MaterialLotSequenceIssuer(IdSequenceService idSequenceService) {
        this.idSequenceService = idSequenceService;
    }

    public Long next(Long tenantId, String abbr, LocalDate receiptDt) throws Exception {
        return idSequenceService.nextValueInNewTransaction(GENERATOR_KEY, tenantId.toString(),
                MaterialLotNoRule.sequenceScope(abbr, receiptDt));
    }
}
