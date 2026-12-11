-- 20261211_0002 생산지시 배합계획 수량기준 다변화: tb_production_batch_dt 컬럼 변경
-- 근거: docs/spec/20261211/20261211_001_생산지시등록_재설계_상세사양서.md 2.4
-- 변경: plate_count -> batch_qty(이름 변경, 의미를 판/개수/중량으로 일반화), qty_basis/qty_unit 신규 추가
-- 기존 데이터(2026-12-10~11 테스트 데이터 포함)는 전부 판 기준으로 만들어졌으므로 qty_basis='PLATE', qty_unit='판'으로 백필한다.
-- 영향 범위: tb_production_batch_dt 컬럼 변경만. 다른 테이블 변경 없음.
-- 선행 스크립트: 20261210_1601_create_production_order_tables.sql, 20261211_0001_production_order_add_fields.sql
-- 롤백: 20261211_0002_production_batch_qty_basis_rollback.sql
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
          AND column_name IN ('batch_qty', 'qty_basis', 'qty_unit')
    ) THEN
        RAISE EXCEPTION '추가하려는 컬럼이 이미 있습니다. 기존 구조를 확인하십시오.';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'tb_production_batch_dt'
          AND column_name = 'plate_count'
    ) THEN
        RAISE EXCEPTION 'plate_count 컬럼이 없습니다. 기존 구조를 확인하십시오.';
    END IF;
END
$preflight$;

ALTER TABLE public.tb_production_batch_dt
    RENAME COLUMN plate_count TO batch_qty;

ALTER TABLE public.tb_production_batch_dt
    ADD COLUMN qty_basis CHARACTER VARYING(10) NULL,
    ADD COLUMN qty_unit  CHARACTER VARYING(10) NULL;

UPDATE public.tb_production_batch_dt
   SET qty_basis = 'PLATE', qty_unit = '판'
 WHERE qty_basis IS NULL;

ALTER TABLE public.tb_production_batch_dt
    ALTER COLUMN qty_basis SET NOT NULL,
    ADD CONSTRAINT tb_production_batch_dt_qty_basis_chk CHECK (qty_basis IN ('PLATE', 'COUNT', 'WEIGHT'));

COMMIT;
