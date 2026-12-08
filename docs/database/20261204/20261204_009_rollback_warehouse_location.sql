-- [롤백] 20261204_014 창고 Location 마스터·품목 지정, 재고·가입고·입고 Location FK
-- 역순으로 제거한다: FK → 입고 상세 컬럼 → 품목 지정 → 마스터.
-- 주의
--   - 재고 3단의 location_code 컬럼은 20261202_003 소유이므로 남긴다(FK만 제거).
--   - Location이 지정된 재고(location_code <> '')가 있으면 중단한다. 롤백 후 마스터 없이 코드만 남기 때문이다.
--   - 가입고·입고 상세 location_code 값은 사라진다. 지정된 행이 있으면 중단한다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF EXISTS (SELECT 1 FROM public.tb_stock_ledger WHERE location_code <> '')
       OR EXISTS (SELECT 1 FROM public.tb_stock_onhand WHERE location_code <> '')
       OR EXISTS (SELECT 1 FROM public.tb_stock_monthly WHERE location_code <> '') THEN
        RAISE EXCEPTION 'Location이 지정된 재고 이력이 있어 롤백할 수 없습니다. 데이터 처리 방안을 먼저 정하십시오.';
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = 'tb_purchase_receipt_dt'
                  AND column_name = 'location_code')
       AND EXISTS (SELECT 1 FROM public.tb_purchase_receipt_dt WHERE location_code <> '') THEN
        RAISE EXCEPTION 'Location이 지정된 입고 상세가 있어 롤백할 수 없습니다.';
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = 'tb_purchase_arrival_dt'
                  AND column_name = 'location_code')
       AND EXISTS (SELECT 1 FROM public.tb_purchase_arrival_dt WHERE location_code <> '') THEN
        RAISE EXCEPTION 'Location이 지정된 가입고 상세가 있어 롤백할 수 없습니다.';
    END IF;
END
$preflight$;

ALTER TABLE public.tb_purchase_receipt_dt DROP CONSTRAINT IF EXISTS fk_purchase_receipt_dt_location;
ALTER TABLE public.tb_purchase_arrival_dt DROP CONSTRAINT IF EXISTS fk_purchase_arrival_dt_location;
ALTER TABLE public.tb_stock_monthly DROP CONSTRAINT IF EXISTS fk_stock_monthly_location;
ALTER TABLE public.tb_stock_onhand DROP CONSTRAINT IF EXISTS fk_stock_onhand_location;
ALTER TABLE public.tb_stock_ledger DROP CONSTRAINT IF EXISTS fk_stock_ledger_location;

ALTER TABLE public.tb_purchase_receipt_dt DROP CONSTRAINT IF EXISTS ck_purchase_receipt_dt_location;
ALTER TABLE public.tb_purchase_receipt_dt DROP COLUMN IF EXISTS location_code;
ALTER TABLE public.tb_purchase_arrival_dt DROP CONSTRAINT IF EXISTS ck_purchase_arrival_dt_location;
ALTER TABLE public.tb_purchase_arrival_dt DROP COLUMN IF EXISTS location_code;

DROP TABLE IF EXISTS public.tb_warehouse_location_material;
DROP TABLE IF EXISTS public.tb_warehouse_location;

COMMIT;
