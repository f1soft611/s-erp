BEGIN;

DO $guard$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.tb_co_work_standard_formula_dt
        GROUP BY tenant_id, work_standard_id, input_order
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION
            'Cannot restore unique input order while duplicate work-standard formula input orders exist';
    END IF;
END;
$guard$;

ALTER TABLE public.tb_co_work_standard_formula_dt
    ADD CONSTRAINT uq_co_work_standard_formula_input_order
        UNIQUE (tenant_id, work_standard_id, input_order);

COMMIT;
