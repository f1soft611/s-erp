-- 20261202_003 롤백: 재고 3단 테이블 삭제
-- 주의: 재고 반영이 시작된 뒤에는 롤백하지 않는다. 데이터가 있으면 중단한다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF (to_regclass('public.tb_purchase_stock_ledger') IS NOT NULL AND EXISTS (SELECT 1 FROM public.tb_purchase_stock_ledger))
       OR (to_regclass('public.tb_purchase_stock_onhand') IS NOT NULL AND EXISTS (SELECT 1 FROM public.tb_purchase_stock_onhand))
       OR (to_regclass('public.tb_purchase_stock_monthly') IS NOT NULL AND EXISTS (SELECT 1 FROM public.tb_purchase_stock_monthly)) THEN
        RAISE EXCEPTION '재고 테이블에 데이터가 있어 롤백을 중단합니다. 백업 후 수동으로 판단하십시오.';
    END IF;
END
$guard$;

DROP TABLE IF EXISTS public.tb_purchase_stock_monthly;
DROP TABLE IF EXISTS public.tb_purchase_stock_onhand;
DROP TABLE IF EXISTS public.tb_purchase_stock_ledger;

COMMIT;
