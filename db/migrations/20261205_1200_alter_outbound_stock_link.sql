-- 20261205_002 출고 상세에 LOT·Location 연결 컬럼 추가, 의뢰 상세 유일 제약을 LOT별 분할 가능 구조로 대체
-- 목적: 출고(MO)를 재고(수불 이력·현재고)와 연결한다. 한 의뢰 품목을 여러 LOT로 나눠 출고하는 분할 행을 허용한다.
-- 근거: docs/spec/20261205/20261205_002_출고재고연결_상세사양서.md 2절
-- 대상 테이블: tb_purchase_outbound_dt (컬럼 3개 추가, 유일 제약 1개 교체, 체크 제약 2개 추가)
-- 영향 범위: 기존 출고 8행은 값이 NULL(재고 연결 이전)로 남아 동작이 바뀌지 않는다. 새 컬럼은 서비스 코드(재고 연결)가 사용한다.
-- 선행: 20261202_002(tb_material_lot), 20261202_003·004(tb_stock_*), 20261124 출고 테이블
-- 읽기 전용 MCP 확인(2026-12-05, s-erp_central_dev): LOT·Location 컬럼 없음, uq_purchase_outbound_dt_request_detail 존재,
--   tb_material_lot UNIQUE (tenant_id, lot_id), 출고 6건·상세 8행, PURCHASE_OUTBOUND 수불 이력 0건.
-- rollback: db/migrations/20261205_1200_alter_outbound_stock_link_rollback.sql (LOT 연결 행이나 출고 수불 이력이 있으면 중단)
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF to_regclass('public.tb_purchase_outbound_dt') IS NULL OR to_regclass('public.tb_material_lot') IS NULL THEN
        RAISE EXCEPTION '선행 테이블(tb_purchase_outbound_dt, tb_material_lot)이 없습니다.';
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'tb_purchase_outbound_dt'
                 AND column_name IN ('location_code', 'lot_id', 'lot_no')) THEN
        RAISE EXCEPTION '출고 상세에 LOT·Location 컬럼이 이미 있습니다. 기존 구조를 확인하십시오.';
    END IF;
END
$preflight$;

ALTER TABLE public.tb_purchase_outbound_dt
    ADD COLUMN location_code VARCHAR(50),
    ADD COLUMN lot_id        BIGINT,
    ADD COLUMN lot_no        VARCHAR(50);

ALTER TABLE public.tb_purchase_outbound_dt
    ADD CONSTRAINT ck_purchase_outbound_dt_location CHECK (location_code IS NULL OR location_code = btrim(location_code)),
    ADD CONSTRAINT ck_purchase_outbound_dt_lot_location CHECK (lot_id IS NULL OR location_code IS NOT NULL),
    ADD CONSTRAINT fk_purchase_outbound_dt_lot FOREIGN KEY (tenant_id, lot_id)
        REFERENCES public.tb_material_lot (tenant_id, lot_id);

-- 의뢰 상세당 한 행 → (의뢰 상세, 창고, Location, LOT)당 한 행. NULL은 서로 달라 기존 행과 충돌하지 않는다.
ALTER TABLE public.tb_purchase_outbound_dt DROP CONSTRAINT uq_purchase_outbound_dt_request_detail;
ALTER TABLE public.tb_purchase_outbound_dt
    ADD CONSTRAINT uq_purchase_outbound_dt_request_stock
    UNIQUE (purchase_outbound_id, purchase_outbound_request_detail_id, warehouse_id, location_code, lot_id);

CREATE INDEX idx_purchase_outbound_dt_lot ON public.tb_purchase_outbound_dt (tenant_id, lot_id);

COMMENT ON COLUMN public.tb_purchase_outbound_dt.location_code IS '출고 Location. 재고 연결 행은 코드 또는 빈 문자열(미지정), 재고 연결 이전 행은 NULL';
COMMENT ON COLUMN public.tb_purchase_outbound_dt.lot_id IS '출고 LOT. 재고 연결 이전 행은 NULL';
COMMENT ON COLUMN public.tb_purchase_outbound_dt.lot_no IS 'LOT번호 사본(화면 표시용)';

COMMIT;
