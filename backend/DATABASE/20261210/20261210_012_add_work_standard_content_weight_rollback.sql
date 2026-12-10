-- 중량 데이터가 있으면 손실 방지를 위해 중단한다.
BEGIN;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.tb_co_work_standard_formula_dt WHERE content_weight IS NOT NULL) THEN
        RAISE EXCEPTION '배합 중량이 존재하여 자동 롤백할 수 없습니다.';
    END IF;
END $$;
ALTER TABLE public.tb_co_work_standard_formula_dt
    DROP CONSTRAINT ck_work_standard_formula_content_weight,
    DROP COLUMN content_weight;
COMMIT;
