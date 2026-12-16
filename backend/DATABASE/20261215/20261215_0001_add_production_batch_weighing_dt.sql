-- 목적: 배합계획(배치)에 "계량일자"를 배합일자(production_dt)와 독립적으로 둘 수 있도록 컬럼 추가
-- 근거: 생산지시현황 일자 수정 기능 추가(2026-12-15 논의) — 계량일자 ≤ 배합일자 ≤ 포장일자 순서 제약
-- 대상 테이블: tb_production_batch_dt
-- 영향 범위: 컬럼 추가만(NULL 허용 없이 바로 NOT NULL로 만들기 위해 기존 행은 production_dt로 백필). 다른 테이블 변경 없음
-- 선행 스크립트: 20261210_1601_create_production_order_tables.sql, 20261211_0002_production_batch_qty_basis.sql
-- 롤백: 20261215_1506_add_production_batch_weighing_dt_rollback.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF to_regclass('public.tb_production_batch_dt') IS NULL THEN
        RAISE EXCEPTION 'tb_production_batch_dt 테이블이 없습니다.';
    END IF;
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'tb_production_batch_dt'
          AND column_name = 'weighing_dt'
    ) THEN
        RAISE EXCEPTION 'weighing_dt 컬럼이 이미 있습니다. 기존 구조를 확인하십시오.';
    END IF;
END
$preflight$;

ALTER TABLE public.tb_production_batch_dt
    ADD COLUMN weighing_dt DATE NULL;

UPDATE public.tb_production_batch_dt
   SET weighing_dt = production_dt
 WHERE weighing_dt IS NULL;

ALTER TABLE public.tb_production_batch_dt
    ALTER COLUMN weighing_dt SET NOT NULL,
    ADD CONSTRAINT tb_production_batch_dt_weighing_dt_chk CHECK (weighing_dt <= production_dt);

COMMIT;
