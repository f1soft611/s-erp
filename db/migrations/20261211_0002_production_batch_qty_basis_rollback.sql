-- 20261211_0002 롤백: tb_production_batch_dt 컬럼 변경 되돌리기
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.tb_production_batch_dt
    DROP CONSTRAINT IF EXISTS tb_production_batch_dt_qty_basis_chk;
ALTER TABLE public.tb_production_batch_dt
    DROP COLUMN IF EXISTS qty_basis,
    DROP COLUMN IF EXISTS qty_unit;
ALTER TABLE public.tb_production_batch_dt
    RENAME COLUMN batch_qty TO plate_count;

COMMIT;
