BEGIN;

-- 1) 공정절차(process_dt) 행 <-> 배합비(formula_dt) 행 연결 테이블
CREATE TABLE IF NOT EXISTS public.tb_co_work_standard_process_input_dt (
    process_input_id    bigserial PRIMARY KEY,
    tenant_id           bigint    NOT NULL REFERENCES public.tb_tenant (tenant_id) ON DELETE RESTRICT,
    work_standard_id    bigint    NOT NULL,
    process_detail_id   bigint    NOT NULL REFERENCES public.tb_co_work_standard_process_dt (process_detail_id) ON DELETE RESTRICT,
    formula_detail_id   bigint    NOT NULL REFERENCES public.tb_co_work_standard_formula_dt (formula_detail_id) ON DELETE RESTRICT,
    sort_seq            integer   NOT NULL,
    created_at          timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by          bigint    NOT NULL,
    updated_at          timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by          bigint    NOT NULL,
    CONSTRAINT uq_co_ws_process_input_formula UNIQUE (tenant_id, formula_detail_id),
    CONSTRAINT uq_co_ws_process_input_seq UNIQUE (tenant_id, process_detail_id, sort_seq),
    CONSTRAINT ck_co_ws_process_input_seq_positive CHECK (sort_seq >= 1)
);

CREATE INDEX IF NOT EXISTS idx_co_ws_process_input_standard
    ON public.tb_co_work_standard_process_input_dt (tenant_id, work_standard_id);

COMMENT ON TABLE public.tb_co_work_standard_process_input_dt IS '작업표준서 공정절차 행과 배합비 행의 투입원료 연결. 연결(ID)이 기준이며 투입순서 라벨은 선택 보조값이다';
COMMENT ON COLUMN public.tb_co_work_standard_process_input_dt.process_detail_id IS '공정절차 행(tb_co_work_standard_process_dt)';
COMMENT ON COLUMN public.tb_co_work_standard_process_input_dt.formula_detail_id IS '배합비 행(tb_co_work_standard_formula_dt). 한 배합비 행은 한 공정에만 연결된다';
COMMENT ON COLUMN public.tb_co_work_standard_process_input_dt.sort_seq IS '공정 행 내 투입 순서(1부터)';

-- 2) 기존 tb_co_work_standard_process_dt.input_materials('가 > 나') 백필
--    - 토큰은 '>'로 분리해 trim, 빈 토큰은 무시한다.
--    - 토큰마다 같은 작업표준서에서 input_order(trim)가 토큰과 같은 배합비 행을 모두(배합비 sort_seq 순) 연결한다.
--    - 일치하는 배합비가 없는 토큰은 버린다.
--    - 한 배합비 행이 여러 공정에서 요구되면 process_detail_id가 가장 작은 공정이 가져간다(같은 공정 안에서는 먼저 나온 토큰).
--    - sort_seq는 공정 행마다 (토큰 순서, 배합비 sort_seq, formula_detail_id) 순으로 1..n.
--    - 이미 연결이 있는 공정 행은 건너뛰고, ON CONFLICT DO NOTHING으로 재실행해도 안전하다.
INSERT INTO public.tb_co_work_standard_process_input_dt
    (tenant_id, work_standard_id, process_detail_id, formula_detail_id, sort_seq, created_by, updated_by)
WITH tokens AS (
    SELECT p.tenant_id, p.work_standard_id, p.process_detail_id, p.created_by, p.updated_by,
           t.ord AS token_ord, btrim(t.token) AS token
      FROM public.tb_co_work_standard_process_dt p
     CROSS JOIN LATERAL regexp_split_to_table(p.input_materials, '>') WITH ORDINALITY AS t(token, ord)
     WHERE btrim(t.token) <> ''
       AND NOT EXISTS (
           SELECT 1 FROM public.tb_co_work_standard_process_input_dt x
            WHERE x.tenant_id = p.tenant_id AND x.process_detail_id = p.process_detail_id)
),
candidates AS (
    SELECT k.tenant_id, k.work_standard_id, k.process_detail_id, k.created_by, k.updated_by,
           k.token_ord, f.formula_detail_id, f.sort_seq AS formula_sort
      FROM tokens k
      JOIN public.tb_co_work_standard_formula_dt f
        ON f.tenant_id = k.tenant_id
       AND f.work_standard_id = k.work_standard_id
       AND btrim(f.input_order) = k.token
     WHERE NOT EXISTS (
           SELECT 1 FROM public.tb_co_work_standard_process_input_dt x
            WHERE x.tenant_id = f.tenant_id AND x.formula_detail_id = f.formula_detail_id)
),
winners AS (
    SELECT DISTINCT ON (tenant_id, formula_detail_id)
           tenant_id, work_standard_id, process_detail_id, created_by, updated_by,
           token_ord, formula_detail_id, formula_sort
      FROM candidates
     ORDER BY tenant_id, formula_detail_id, process_detail_id, token_ord
)
SELECT tenant_id, work_standard_id, process_detail_id, formula_detail_id,
       row_number() OVER (PARTITION BY tenant_id, process_detail_id
                          ORDER BY token_ord, formula_sort, formula_detail_id)::integer,
       created_by, updated_by
  FROM winners
ON CONFLICT DO NOTHING;

COMMIT;
