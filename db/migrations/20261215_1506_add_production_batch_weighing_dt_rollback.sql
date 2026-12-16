-- 롤백: 20261215_1506_add_production_batch_weighing_dt.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.tb_production_batch_dt
    DROP CONSTRAINT IF EXISTS tb_production_batch_dt_weighing_dt_chk;

ALTER TABLE public.tb_production_batch_dt
    DROP COLUMN IF EXISTS weighing_dt;

COMMIT;
