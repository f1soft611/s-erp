-- 20261208_1100 롤백: unit_price를 다시 NOT NULL로 되돌린다.
-- 이력 번호 20261208_001 ↔ db/migrations 번호 20261208_1100_* (이력 번호는 날짜 폴더 순번, 마이그레이션 번호는 실행 순번. 적용 순서 1100→1101→1102→1103→1104)
-- 단가가 NULL인 견적 행이 있으면 되돌릴 수 없으므로 중단한다(해당 행의 단가를 먼저 채워야 한다).
BEGIN;

DO $guard$
DECLARE
    v_null_count bigint;
BEGIN
    SELECT count(*) INTO v_null_count FROM public.tb_sales_quotation_dt WHERE unit_price IS NULL;
    IF v_null_count > 0 THEN
        RAISE EXCEPTION '단가가 NULL인 견적 상세 % 건이 있어 NOT NULL로 되돌릴 수 없습니다.', v_null_count;
    END IF;
END
$guard$;

ALTER TABLE public.tb_sales_quotation_dt ALTER COLUMN unit_price SET NOT NULL;

COMMIT;
