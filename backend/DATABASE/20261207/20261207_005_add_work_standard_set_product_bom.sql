-- Adds consume_process / bom_type to the work-standard set-product detail so it is managed like sub-materials.
-- Existing rows get bom_type 'SET' (WORK_STANDARD_BOM_TYPE item from 20261207_004) and an empty consume_process.
BEGIN;

LOCK TABLE public.tb_co_work_standard_set_product_dt IN SHARE ROW EXCLUSIVE MODE;

ALTER TABLE public.tb_co_work_standard_set_product_dt
    ADD COLUMN IF NOT EXISTS consume_process text NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS bom_type text NOT NULL DEFAULT '';

UPDATE public.tb_co_work_standard_set_product_dt
SET bom_type = 'SET'
WHERE bom_type = '';

COMMIT;
