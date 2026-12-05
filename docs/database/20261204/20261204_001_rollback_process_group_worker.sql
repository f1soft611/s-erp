-- 20261204_001_create_process_group_worker.sql 롤백.
-- 데이터가 있으면 중단한다(실수로 등록한 작업자 데이터를 날리지 않기 위함).
BEGIN;

DO $guard$
BEGIN
    IF to_regclass('public.tb_process_group_worker') IS NULL THEN
        RETURN;
    END IF;
    IF EXISTS (SELECT 1 FROM public.tb_process_group_worker) THEN
        RAISE EXCEPTION 'tb_process_group_worker has data; rollback manually after confirming data loss is acceptable.';
    END IF;
END
$guard$;

DROP TABLE IF EXISTS public.tb_process_group_worker;

COMMIT;
