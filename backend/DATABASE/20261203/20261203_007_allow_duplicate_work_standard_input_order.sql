BEGIN;

ALTER TABLE public.tb_co_work_standard_formula_dt
    DROP CONSTRAINT uq_co_work_standard_formula_input_order;

COMMIT;
