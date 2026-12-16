-- 목적: 이 시드가 변경한 약어만 원래 값으로 복원한다.
-- 대상: tb_common_code_item, migration_20261215_doc_initial_backup.
-- 선행: 20261215_1045_seed_change_doc_number_initials.sql.
-- 백업 대상 행이 삭제되었거나 약어가 이후 변경되었다면 전체 중단한다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF current_database() <> 's-erp_central_dev' THEN
        RAISE EXCEPTION 'This rollback is restricted to s-erp_central_dev';
    END IF;
    IF to_regclass('public.migration_20261215_doc_initial_backup') IS NULL THEN
        RAISE EXCEPTION 'Migration backup is missing';
    END IF;
END
$preflight$;

LOCK TABLE public.tb_common_code_item, public.migration_20261215_doc_initial_backup
    IN SHARE ROW EXCLUSIVE MODE;

DO $guard$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.migration_20261215_doc_initial_backup backup
        LEFT JOIN public.tb_common_code_item item
          ON item.common_code_item_id = backup.common_code_item_id
        WHERE item.common_code_item_id IS NULL
           OR item.item_nm_abbr IS DISTINCT FROM backup.seeded_abbr
    ) THEN
        RAISE EXCEPTION 'Rollback stopped: a seeded item was removed or its abbreviation changed';
    END IF;
END
$guard$;

UPDATE public.tb_common_code_item item
SET item_nm_abbr = backup.previous_abbr
FROM public.migration_20261215_doc_initial_backup backup
WHERE item.common_code_item_id = backup.common_code_item_id;

DROP TABLE public.migration_20261215_doc_initial_backup;
COMMIT;
