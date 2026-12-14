-- 롤백: 20261210_1601_create_production_order_tables.sql
-- 생성 역순으로 삭제한다. 데이터가 있으면 전부 사라진다(DROP CASCADE 없이 FK 역순 삭제).
BEGIN;
SET LOCAL lock_timeout = '5s';

DROP TABLE IF EXISTS public.tb_production_package_material_dt;
DROP TABLE IF EXISTS public.tb_production_batch_material_dt;
DROP TABLE IF EXISTS public.tb_production_package_batch_link_dt;
DROP TABLE IF EXISTS public.tb_production_batch_dt;
DROP TABLE IF EXISTS public.tb_production_package_dt;

COMMIT;
