BEGIN;

DO $guard$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.tb_co_work_standard_formula_dt
        LIMIT 1
    ) THEN
        RAISE EXCEPTION
            'Work-standard formula rows exist; refusing to replace the legacy formula contract';
    END IF;
END;
$guard$;

ALTER TABLE public.tb_co_work_standard_formula_dt
    DROP COLUMN process_name,
    DROP COLUMN input_qty,
    DROP COLUMN ratio,
    DROP COLUMN lot_input,
    DROP COLUMN substitute,
    DROP COLUMN remark,
    ADD COLUMN input_order VARCHAR(100) NOT NULL,
    ADD COLUMN content_percent NUMERIC NOT NULL DEFAULT 0,
    ADD COLUMN consume_process TEXT NOT NULL DEFAULT '',
    ADD COLUMN bom_type TEXT NOT NULL DEFAULT '',
    ADD COLUMN material_dissolving BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN valid_from DATE,
    ADD COLUMN valid_to DATE,
    ADD CONSTRAINT ck_co_work_standard_formula_content_percent
        CHECK (content_percent >= 0 AND content_percent <= 100),
    ADD CONSTRAINT ck_co_work_standard_formula_valid_dates
        CHECK (valid_to IS NULL OR valid_from IS NULL OR valid_to >= valid_from),
    ADD CONSTRAINT uq_co_work_standard_formula_input_order
        UNIQUE (tenant_id, work_standard_id, input_order);

ALTER TABLE public.tb_co_work_standard_hd
    ADD CONSTRAINT uq_co_work_standard_hd_tenant_management_no
        UNIQUE (tenant_id, management_no);

ALTER TABLE public.tb_co_work_standard_process_dt
    ADD CONSTRAINT ck_co_work_standard_process_qty_integer
        CHECK (qty = trunc(qty)),
    ADD CONSTRAINT ck_co_work_standard_process_work_minutes_integer
        CHECK (work_minutes = trunc(work_minutes));

COMMIT;
