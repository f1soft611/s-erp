-- Removes the columns added by 20261207_005. Their values are lost.
BEGIN;

ALTER TABLE public.tb_co_work_standard_set_product_dt
    DROP COLUMN IF EXISTS consume_process,
    DROP COLUMN IF EXISTS bom_type;

COMMIT;
