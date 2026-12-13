-- 롤백: 20261210_1600_work_standard_formula_add_content_weight.sql
-- content_weight 컬럼을 제거한다. 적용 이후 입력된 값이 있으면 그 값은 사라진다(전부 NULL일 때만 무손실).
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.tb_co_work_standard_formula_dt
    DROP COLUMN IF EXISTS content_weight;

COMMIT;
