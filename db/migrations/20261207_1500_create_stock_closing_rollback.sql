-- 20261207_004 재고입출마감 테이블 rollback (이력이 있으면 중단)
BEGIN;
DO $guard$
BEGIN
    IF to_regclass('public.tb_stock_closing') IS NOT NULL
       AND EXISTS (SELECT 1 FROM public.tb_stock_closing) THEN
        RAISE EXCEPTION '마감 이력이 있어 롤백할 수 없습니다. 이력을 먼저 확인하십시오.';
    END IF;
END
$guard$;
DROP TABLE IF EXISTS public.tb_stock_closing;
COMMIT;
