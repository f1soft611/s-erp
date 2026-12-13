-- 목적: 작업표준서 배합 상세에 실제 입력 중량을 저장한다.
-- 대상: public.tb_co_work_standard_formula_dt; 기존 행의 중량은 NULL로 유지한다.
-- 선행: 작업표준서 배합비 스키마. 롤백: 동일 이름의 _rollback.sql.
BEGIN;
ALTER TABLE public.tb_co_work_standard_formula_dt
    ADD COLUMN content_weight numeric,
    ADD CONSTRAINT ck_work_standard_formula_content_weight
        CHECK (content_weight IS NULL OR (content_weight >= 0 AND content_weight <> 'NaN'::numeric));
COMMIT;
