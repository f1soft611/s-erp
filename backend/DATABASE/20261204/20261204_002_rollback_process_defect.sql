-- 20261204_002_create_process_defect.sql 롤백.
-- 데이터가 있으면 중단한다.
BEGIN;

DO $guard$
BEGIN
    IF to_regclass('public.tb_process_defect_item') IS NOT NULL
       AND EXISTS (SELECT 1 FROM public.tb_process_defect_item) THEN
        RAISE EXCEPTION 'tb_process_defect_item has data; rollback manually after confirming data loss is acceptable.';
    END IF;
    IF to_regclass('public.tb_defect_item') IS NOT NULL
       AND EXISTS (SELECT 1 FROM public.tb_defect_item) THEN
        RAISE EXCEPTION 'tb_defect_item has data; rollback manually after confirming data loss is acceptable.';
    END IF;
END
$guard$;

DROP TABLE IF EXISTS public.tb_process_defect_item;
DROP TABLE IF EXISTS public.tb_defect_item;

COMMIT;
