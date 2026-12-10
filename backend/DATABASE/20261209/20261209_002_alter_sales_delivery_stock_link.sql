-- 20261209_002 납품 상세 재고 연계: 창고·재고 처리 상태 컬럼, 납품 LOT 분할 상세 테이블, 수불 유형 SALES_DELIVERY
-- 목적: 납품 등록을 재고(수불 이력·현재고)와 연결한다. 한 납품 상세를 여러 LOT·Location으로 나눠 출고하는 분할 행을 기록한다.
-- 근거: docs/spec/20261209/20261209_004_납품등록재고연계_상세사양서.md
-- 대상 DB: s-erp_central (current_database() 확인, 다르면 중단)
-- 대상 테이블:
--   tb_sales_delivery_dt   컬럼 4개 추가(warehouse_id, stock_status, stock_processed_at, stock_processed_by), UNIQUE 1개·FK 1개·CHECK 1개 추가
--   tb_sales_delivery_lot_dt 신규(납품 상세 LOT 분할)
--   tb_stock_ledger        ck_stock_ledger_io_type에 'SALES_DELIVERY' 추가(출고 부호는 기존 ck_stock_ledger_sign_rule의 ELSE -1로 충족)
-- 영향 범위: 기존 납품 상세 행은 stock_status='NA'(기본값), 나머지 신규 컬럼은 NULL이라 동작이 바뀌지 않는다.
--   신규 컬럼·테이블은 서비스 코드(재고 연계)가 사용하므로 코드보다 먼저 적용한다.
--   tb_sales_delivery_lot_dt.warehouse_id는 tb_warehouse_location 복합 FK(tenant_id, warehouse_id, location_code)에 필요해 추가한 컬럼이며,
--   납품 상세의 (detail_id, delivery_id, tenant_id, warehouse_id) FK로 상세의 창고와 항상 같게 강제된다.
-- 선행 스크립트: 20261202_014(tb_material_lot), 20261202_015·016(tb_stock_*), 20261204_003(tb_warehouse_location), 납품 테이블(20261104 이후)
-- 읽기 전용 MCP 확인(2026-12-09, s-erp_central): tb_sales_delivery_dt에 위 컬럼 없음, PK는 sales_delivery_detail_id 단독(복합 UNIQUE 없음),
--   tb_material_lot UNIQUE (tenant_id, lot_id) = uq_material_lot_tenant_id, tb_warehouse_location UNIQUE (tenant_id, warehouse_id, location_code) = uq_warehouse_location_key,
--   ck_stock_ledger_io_type 허용 값 8개(OPENING~RETURN_OUT).
-- rollback: db/migrations/20261209_1100_sales_delivery_stock_link_rollback.sql
--   (SALES_DELIVERY 수불 이력, 납품 LOT 상세 행, 재고 처리 상태가 NA가 아닌 납품 상세가 있으면 중단)
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '대상 DB가 s-erp_central이 아닙니다: %', current_database();
    END IF;
    IF to_regclass('public.tb_sales_delivery_dt') IS NULL OR to_regclass('public.tb_material_lot') IS NULL
       OR to_regclass('public.tb_warehouse') IS NULL OR to_regclass('public.tb_warehouse_location') IS NULL
       OR to_regclass('public.tb_stock_ledger') IS NULL THEN
        RAISE EXCEPTION '선행 테이블(tb_sales_delivery_dt, tb_material_lot, tb_warehouse, tb_warehouse_location, tb_stock_ledger)이 없습니다.';
    END IF;
    IF to_regclass('public.tb_sales_delivery_lot_dt') IS NOT NULL THEN
        RAISE EXCEPTION 'tb_sales_delivery_lot_dt가 이미 있습니다. 기존 구조를 확인하십시오.';
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'tb_sales_delivery_dt'
                 AND column_name IN ('warehouse_id', 'stock_status', 'stock_processed_at', 'stock_processed_by')) THEN
        RAISE EXCEPTION '납품 상세에 재고 연계 컬럼이 이미 있습니다. 기존 구조를 확인하십시오.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conrelid = 'public.tb_stock_ledger'::regclass AND conname = 'ck_stock_ledger_io_type') THEN
        RAISE EXCEPTION 'ck_stock_ledger_io_type이 없어 수불 유형을 확장할 수 없습니다.';
    END IF;
END
$preflight$;

-- 1) 납품 상세: 창고·재고 처리 상태. 기존 행은 NA(재고 연계 이전).
ALTER TABLE public.tb_sales_delivery_dt
    ADD COLUMN warehouse_id        BIGINT,
    ADD COLUMN stock_status        VARCHAR(10) NOT NULL DEFAULT 'NA',
    ADD COLUMN stock_processed_at  TIMESTAMP,
    ADD COLUMN stock_processed_by  VARCHAR(100);

ALTER TABLE public.tb_sales_delivery_dt
    ADD CONSTRAINT ck_sales_delivery_dt_stock_status CHECK (stock_status IN ('NA', 'APPLIED', 'PENDING')),
    ADD CONSTRAINT fk_sales_delivery_dt_warehouse FOREIGN KEY (warehouse_id) REFERENCES public.tb_warehouse (warehouse_id),
    -- LOT 상세가 상세·헤더·테넌트·창고를 한 번에 참조하도록 하는 보조 유일 키(PK의 상위 집합이라 항상 유일).
    ADD CONSTRAINT uq_sales_delivery_dt_stock_ref UNIQUE (sales_delivery_detail_id, sales_delivery_id, tenant_id, warehouse_id);

CREATE INDEX idx_sales_delivery_dt_warehouse ON public.tb_sales_delivery_dt (tenant_id, warehouse_id);

-- 2) 납품 LOT 분할 상세
CREATE TABLE public.tb_sales_delivery_lot_dt (
    sales_delivery_lot_id    BIGSERIAL     NOT NULL,
    sales_delivery_detail_id BIGINT        NOT NULL,
    sales_delivery_id        BIGINT        NOT NULL,
    tenant_id                BIGINT        NOT NULL,
    warehouse_id             BIGINT        NOT NULL,
    lot_seq                  INTEGER       NOT NULL,
    location_code            VARCHAR(50)   NOT NULL DEFAULT '',
    lot_id                   BIGINT        NOT NULL,
    delivery_qty             NUMERIC(19,6) NOT NULL,
    created_at               TIMESTAMP     NOT NULL DEFAULT now(),
    CONSTRAINT pk_sales_delivery_lot_dt PRIMARY KEY (sales_delivery_lot_id),
    CONSTRAINT uq_sales_delivery_lot_dt_seq UNIQUE (sales_delivery_detail_id, lot_seq),
    CONSTRAINT ck_sales_delivery_lot_dt_qty CHECK (delivery_qty > 0 AND delivery_qty <> 'NaN'::numeric),
    CONSTRAINT ck_sales_delivery_lot_dt_seq CHECK (lot_seq > 0),
    CONSTRAINT ck_sales_delivery_lot_dt_location CHECK (location_code = btrim(location_code)),
    CONSTRAINT fk_sales_delivery_lot_dt_detail FOREIGN KEY (sales_delivery_detail_id, sales_delivery_id, tenant_id, warehouse_id)
        REFERENCES public.tb_sales_delivery_dt (sales_delivery_detail_id, sales_delivery_id, tenant_id, warehouse_id),
    CONSTRAINT fk_sales_delivery_lot_dt_lot FOREIGN KEY (tenant_id, lot_id)
        REFERENCES public.tb_material_lot (tenant_id, lot_id),
    CONSTRAINT fk_sales_delivery_lot_dt_location FOREIGN KEY (tenant_id, warehouse_id, location_code)
        REFERENCES public.tb_warehouse_location (tenant_id, warehouse_id, location_code)
);

CREATE INDEX idx_sales_delivery_lot_dt_lot ON public.tb_sales_delivery_lot_dt (tenant_id, lot_id);
CREATE INDEX idx_sales_delivery_lot_dt_delivery ON public.tb_sales_delivery_lot_dt (sales_delivery_id);

-- 3) 수불 유형 확장(기존 8개 + SALES_DELIVERY)
ALTER TABLE public.tb_stock_ledger DROP CONSTRAINT ck_stock_ledger_io_type;
ALTER TABLE public.tb_stock_ledger ADD CONSTRAINT ck_stock_ledger_io_type CHECK (io_type IN (
    'OPENING', 'PURCHASE_RECEIPT', 'PURCHASE_OUTBOUND', 'TRANSFER_IN', 'TRANSFER_OUT',
    'ADJUST_IN', 'ADJUST_OUT', 'RETURN_OUT', 'SALES_DELIVERY'));

COMMENT ON COLUMN public.tb_sales_delivery_dt.warehouse_id IS '출고 창고. 재고 연계 이전 행은 NULL';
COMMENT ON COLUMN public.tb_sales_delivery_dt.stock_status IS '재고 처리 상태: NA(재고 비대상·연계 이전), APPLIED(수불 반영), PENDING(반영 대기)';
COMMENT ON COLUMN public.tb_sales_delivery_dt.stock_processed_at IS '재고 처리 일시';
COMMENT ON COLUMN public.tb_sales_delivery_dt.stock_processed_by IS '재고 처리자';
COMMENT ON TABLE public.tb_sales_delivery_lot_dt IS '납품 상세 LOT·Location 분할 행(수불 이력 SALES_DELIVERY의 원천 상세)';
COMMENT ON COLUMN public.tb_sales_delivery_lot_dt.lot_id IS '출고 LOT. LOT 미관리 품목은 tb_material_lot의 공용 고정 LOT 행을 쓴다';
COMMENT ON COLUMN public.tb_sales_delivery_lot_dt.location_code IS '출고 Location(WMS 미사용 빈 문자열)';

COMMIT;
