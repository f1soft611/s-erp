-- 20261209_1000 롤백: 재고관리 소수점 정책(GRID_DECIMAL_STOCK) 삭제 (s-erp_central)
-- 주의: 코드(재고 화면·기초재고 서버)가 STOCK 정책을 읽도록 바뀐 뒤에는 정책이 없으면 기본값(수량 0자리)이 적용된다. 코드를 되돌린 뒤 롤백한다.
-- 정책 화면에서 값을 바꾼 뒤에는 변경 이력(tb_system_policy_history)이 남는다. 이력은 정책 테이블을 FK로 참조하지 않아 그대로 남는다.
BEGIN;

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION 's-erp_central 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

DELETE FROM tb_system_policy WHERE policy_code = 'GRID_DECIMAL_STOCK';

COMMIT;
