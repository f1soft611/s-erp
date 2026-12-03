BEGIN;

DO $guard$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.tb_co_work_standard_formula_dt
        LIMIT 1
    ) THEN
        RAISE EXCEPTION
            'Work-standard formula rows exist; refusing to remove the legacy formula contract';
    END IF;
END;
$guard$;

ALTER TABLE public.tb_co_work_standard_process_dt
    DROP CONSTRAINT ck_co_work_standard_process_qty_integer,
    DROP CONSTRAINT ck_co_work_standard_process_work_minutes_integer;

ALTER TABLE public.tb_co_work_standard_hd
    DROP CONSTRAINT uq_co_work_standard_hd_tenant_management_no;

ALTER TABLE public.tb_co_work_standard_formula_dt
    DROP CONSTRAINT uq_co_work_standard_formula_input_order,
    DROP CONSTRAINT ck_co_work_standard_formula_valid_dates,
    DROP CONSTRAINT ck_co_work_standard_formula_content_percent,
    DROP COLUMN input_order,
    DROP COLUMN content_percent,
    DROP COLUMN consume_process,
    DROP COLUMN bom_type,
    DROP COLUMN material_dissolving,
    DROP COLUMN valid_from,
    DROP COLUMN valid_to,
    ADD COLUMN process_name TEXT NOT NULL DEFAULT '',
    ADD COLUMN input_qty NUMERIC NOT NULL CHECK (input_qty > 0),
    ADD COLUMN ratio NUMERIC NOT NULL DEFAULT 0,
    ADD COLUMN lot_input BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN substitute TEXT NOT NULL DEFAULT '',
    ADD COLUMN remark TEXT NOT NULL DEFAULT '';

COMMIT;
