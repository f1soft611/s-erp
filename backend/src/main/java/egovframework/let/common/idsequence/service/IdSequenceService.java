package egovframework.let.common.idsequence.service;

public interface IdSequenceService {

    Long nextValue(String generatorKey, String scopeKey1, String scopeKey2) throws Exception;

    /**
     * 별도의 짧은 트랜잭션(REQUIRES_NEW)에서 채번하고 바로 커밋한다. 호출한 업무 트랜잭션이 끝날 때까지 순번 행을 잠그지 않아
     * 같은 종류·날짜의 저장이 서로 기다리지 않는다. 대신 업무가 롤백되면 그 번호는 다시 쓰지 않는다(결번 허용, 오너 확정 2026-12-07).
     */
    Long nextValueInNewTransaction(String generatorKey, String scopeKey1, String scopeKey2) throws Exception;

    void advanceToAtLeast(String generatorKey, String scopeKey1, String scopeKey2, Long minimumValue)
            throws Exception;
}