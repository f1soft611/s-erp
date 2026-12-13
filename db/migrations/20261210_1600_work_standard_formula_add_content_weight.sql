-- 20261210_001 작업표준서 배합비에 중량(1판 기준) 컬럼 추가
-- 목적: 생산지시등록(production order) 원자재 소요량 계산은 배합비 함량(%)이 아니라
--       1판 기준 실제 투입중량이 필요하다. 기존 content_percent(함량%)는 그대로 두고
--       원료별 중량을 별도 컬럼으로 추가한다. 단위는 같은 행의 unit 컬럼을 그대로 쓴다.
-- 대상 테이블: tb_co_work_standard_formula_dt
-- 영향 범위: 컬럼 추가만(NULL 허용), 기존 작업표준서 조회/저장 코드·화면 동작에 영향 없음.
--            기존 데이터는 모두 NULL(미입력)이며, 생산지시 쪽은 NULL이면 공정계획 생성을 막는다.
-- 선행 스크립트: 없음
-- 근거: docs/spec/20261210/20261210_001_생산지시등록_상세사양서.md 1.1
-- 롤백: 20261210_1600_work_standard_formula_add_content_weight_rollback.sql (컬럼 삭제, 데이터 손실 있음 — 전부 NULL이라 안전)
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF to_regclass('public.tb_co_work_standard_formula_dt') IS NULL THEN
        RAISE EXCEPTION '대상 테이블 tb_co_work_standard_formula_dt 가 없습니다.';
    END IF;
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'tb_co_work_standard_formula_dt'
          AND column_name = 'content_weight'
    ) THEN
        RAISE EXCEPTION 'content_weight 컬럼이 이미 있습니다.';
    END IF;
END
$preflight$;

ALTER TABLE public.tb_co_work_standard_formula_dt
    ADD COLUMN content_weight NUMERIC NULL;

COMMENT ON COLUMN public.tb_co_work_standard_formula_dt.content_weight
    IS '1판 기준 이 원료의 투입중량. 단위는 같은 행의 unit 컬럼을 따른다. 생산지시 공정계획 소요량 계산에 사용, NULL이면 계산 불가';

COMMIT;

-- 확인(읽기 전용)
-- SELECT formula_detail_id, work_standard_id, material_id, content_percent, content_weight, unit
--   FROM tb_co_work_standard_formula_dt ORDER BY work_standard_id, sort_seq LIMIT 20;
