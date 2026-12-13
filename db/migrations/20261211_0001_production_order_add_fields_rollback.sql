-- 20261211_0001 롤백: 생산지시 포장계획/배치 추가 컬럼 제거
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.tb_production_batch_dt
    DROP CONSTRAINT IF EXISTS tb_production_batch_dt_cancel_at_chk;
ALTER TABLE public.tb_production_batch_dt
    DROP COLUMN IF EXISTS cancel_at;

ALTER TABLE public.tb_production_package_dt
    DROP CONSTRAINT IF EXISTS tb_production_package_dt_cancel_at_chk,
    DROP CONSTRAINT IF EXISTS tb_production_package_dt_outsourced_at_chk,
    DROP CONSTRAINT IF EXISTS tb_production_package_dt_equipment_id_fk;
ALTER TABLE public.tb_production_package_dt
    DROP COLUMN IF EXISTS cancel_at,
    DROP COLUMN IF EXISTS outsourced_at,
    DROP COLUMN IF EXISTS equipment_id;

COMMIT;
