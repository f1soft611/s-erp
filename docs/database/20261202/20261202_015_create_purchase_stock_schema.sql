-- 20261202_003 재고 3단 테이블 생성: 수불 이력 / 현재고 / 년월별 재고 (수량만)
-- 근거: docs/spec/20261202/20261202_015_재고3단테이블_상세사양서.md
-- 읽기 전용 MCP 확인(2026-12-02, s-erp_central_dev, PostgreSQL 18.4):
--   대상 3개 테이블 없음, tb_material_lot UNIQUE (tenant_id, lot_id), tb_material_info UNIQUE (material_id, tenant_id),
--   tb_warehouse PK (warehouse_id). 명명·감사 컬럼은 tb_purchase_receipt_hd/dt 관례를 따른다.
-- 선행: 20261202_002(tb_material_lot). 대상 DB를 확인한 뒤 한 번만 실행한다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF to_regclass('public.tb_purchase_stock_ledger') IS NOT NULL
       OR to_regclass('public.tb_purchase_stock_onhand') IS NOT NULL
       OR to_regclass('public.tb_purchase_stock_monthly') IS NOT NULL THEN
        RAISE EXCEPTION '재고 테이블이 이미 있습니다. 기존 구조를 확인하십시오.';
    END IF;
    IF to_regclass('public.tb_material_lot') IS NULL OR to_regclass('public.tb_material_info') IS NULL
       OR to_regclass('public.tb_warehouse') IS NULL OR to_regclass('public.tb_tenant') IS NULL THEN
        RAISE EXCEPTION '선행 테이블(tb_tenant, tb_warehouse, tb_material_info, tb_material_lot)이 없습니다.';
    END IF;
END
$preflight$;

-- 1) 수불 이력: 추가만 한다. 취소·수정은 반대분개 행으로 기록한다.
CREATE TABLE public.tb_purchase_stock_ledger (
    purchase_stock_ledger_id  BIGSERIAL NOT NULL,
    tenant_id                 BIGINT NOT NULL,
    posting_dt                DATE NOT NULL,
    io_type                   VARCHAR(50) NOT NULL,
    io_sign                   SMALLINT NOT NULL,
    io_qty                    NUMERIC(19, 6) NOT NULL,
    warehouse_id              BIGINT NOT NULL,
    location_code             VARCHAR(50) NOT NULL DEFAULT '',
    material_id               BIGINT NOT NULL,
    lot_id                    BIGINT NOT NULL,
    source_type               VARCHAR(50),
    source_id                 BIGINT,
    source_detail_id          BIGINT,
    source_no                 VARCHAR(50),
    reverse_ledger_id         BIGINT,
    remark                    VARCHAR(500),
    created_by                VARCHAR(100),
    created_at                TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT pk_purchase_stock_ledger PRIMARY KEY (purchase_stock_ledger_id),
    CONSTRAINT fk_purchase_stock_ledger_tenant FOREIGN KEY (tenant_id)
        REFERENCES public.tb_tenant (tenant_id),
    CONSTRAINT fk_purchase_stock_ledger_warehouse FOREIGN KEY (warehouse_id)
        REFERENCES public.tb_warehouse (warehouse_id),
    CONSTRAINT fk_purchase_stock_ledger_material FOREIGN KEY (material_id, tenant_id)
        REFERENCES public.tb_material_info (material_id, tenant_id),
    CONSTRAINT fk_purchase_stock_ledger_lot FOREIGN KEY (tenant_id, lot_id)
        REFERENCES public.tb_material_lot (tenant_id, lot_id),
    CONSTRAINT fk_purchase_stock_ledger_reverse FOREIGN KEY (reverse_ledger_id)
        REFERENCES public.tb_purchase_stock_ledger (purchase_stock_ledger_id),
    CONSTRAINT ck_purchase_stock_ledger_io_qty CHECK (io_qty > 0),
    CONSTRAINT ck_purchase_stock_ledger_io_sign CHECK (io_sign IN (1, -1)),
    CONSTRAINT ck_purchase_stock_ledger_io_type CHECK (io_type IN (
        'OPENING', 'PURCHASE_RECEIPT', 'PURCHASE_OUTBOUND', 'TRANSFER_IN', 'TRANSFER_OUT',
        'ADJUST_IN', 'ADJUST_OUT', 'RETURN_OUT')),
    -- 입고성 유형은 +1, 출고성 유형은 -1. 반대분개(reverse_ledger_id 있음)는 반대 부호.
    CONSTRAINT ck_purchase_stock_ledger_sign_rule CHECK (
        io_sign = (CASE WHEN io_type IN ('OPENING', 'PURCHASE_RECEIPT', 'TRANSFER_IN', 'ADJUST_IN') THEN 1 ELSE -1 END)
                * (CASE WHEN reverse_ledger_id IS NULL THEN 1 ELSE -1 END)),
    CONSTRAINT ck_purchase_stock_ledger_location CHECK (location_code = btrim(location_code)),
    CONSTRAINT ck_purchase_stock_ledger_not_self_reverse CHECK (
        reverse_ledger_id IS NULL OR reverse_ledger_id <> purchase_stock_ledger_id)
);

CREATE INDEX ix_purchase_stock_ledger_stock_key
    ON public.tb_purchase_stock_ledger (tenant_id, material_id, warehouse_id, location_code, lot_id, posting_dt);
CREATE INDEX ix_purchase_stock_ledger_tenant_posting_dt
    ON public.tb_purchase_stock_ledger (tenant_id, posting_dt);
CREATE INDEX ix_purchase_stock_ledger_source
    ON public.tb_purchase_stock_ledger (tenant_id, source_type, source_detail_id);
CREATE INDEX ix_purchase_stock_ledger_tenant_lot
    ON public.tb_purchase_stock_ledger (tenant_id, lot_id);
CREATE UNIQUE INDEX uq_purchase_stock_ledger_reverse
    ON public.tb_purchase_stock_ledger (reverse_ledger_id)
    WHERE reverse_ledger_id IS NOT NULL;

COMMENT ON TABLE public.tb_purchase_stock_ledger IS '재고 수불 이력(원장). 추가만 하며 취소·수정은 반대분개 행으로 기록';
COMMENT ON COLUMN public.tb_purchase_stock_ledger.purchase_stock_ledger_id IS '수불 이력 ID(PK)';
COMMENT ON COLUMN public.tb_purchase_stock_ledger.tenant_id IS '테넌트 ID';
COMMENT ON COLUMN public.tb_purchase_stock_ledger.posting_dt IS '수불일자. 년월별 재고의 귀속 월 기준';
COMMENT ON COLUMN public.tb_purchase_stock_ledger.io_type IS '입출 유형(OPENING 기초, PURCHASE_RECEIPT 구매입고, PURCHASE_OUTBOUND 출고, TRANSFER_IN/OUT 이동, ADJUST_IN/OUT 조정, RETURN_OUT 반품)';
COMMENT ON COLUMN public.tb_purchase_stock_ledger.io_sign IS '방향(+1 증가, -1 감소). 반대분개는 원 유형의 반대 부호';
COMMENT ON COLUMN public.tb_purchase_stock_ledger.io_qty IS '수불 수량(항상 양수)';
COMMENT ON COLUMN public.tb_purchase_stock_ledger.warehouse_id IS '창고 ID';
COMMENT ON COLUMN public.tb_purchase_stock_ledger.location_code IS 'Location 코드. WMS 정책(WAREHOUSE_MANAGE_LOCATION) 미사용이면 빈 문자열';
COMMENT ON COLUMN public.tb_purchase_stock_ledger.material_id IS '품목 ID';
COMMENT ON COLUMN public.tb_purchase_stock_ledger.lot_id IS 'LOT ID(tb_material_lot)';
COMMENT ON COLUMN public.tb_purchase_stock_ledger.source_type IS '원천 문서 종류(PURCHASE_RECEIPT, PURCHASE_OUTBOUND 등)';
COMMENT ON COLUMN public.tb_purchase_stock_ledger.source_id IS '원천 문서 헤더 ID';
COMMENT ON COLUMN public.tb_purchase_stock_ledger.source_detail_id IS '원천 문서 상세 ID';
COMMENT ON COLUMN public.tb_purchase_stock_ledger.source_no IS '원천 문서번호(MI-…, MO-…)';
COMMENT ON COLUMN public.tb_purchase_stock_ledger.reverse_ledger_id IS '반대분개일 때 취소 대상 수불 이력 ID. 원 이력당 1건';
COMMENT ON COLUMN public.tb_purchase_stock_ledger.remark IS '비고';
COMMENT ON COLUMN public.tb_purchase_stock_ledger.created_by IS '등록자 로그인 ID';
COMMENT ON COLUMN public.tb_purchase_stock_ledger.created_at IS '등록일시';

-- 2) 현재고: 이력과 같은 트랜잭션에서 증감한다. 재고 단위당 1행.
CREATE TABLE public.tb_purchase_stock_onhand (
    purchase_stock_onhand_id  BIGSERIAL NOT NULL,
    tenant_id                 BIGINT NOT NULL,
    warehouse_id              BIGINT NOT NULL,
    location_code             VARCHAR(50) NOT NULL DEFAULT '',
    material_id               BIGINT NOT NULL,
    lot_id                    BIGINT NOT NULL,
    stock_qty                 NUMERIC(19, 6) NOT NULL DEFAULT 0,
    created_by                VARCHAR(100),
    created_at                TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by                VARCHAR(100),
    updated_at                TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT pk_purchase_stock_onhand PRIMARY KEY (purchase_stock_onhand_id),
    CONSTRAINT uq_purchase_stock_onhand_stock_key UNIQUE (tenant_id, warehouse_id, location_code, material_id, lot_id),
    CONSTRAINT fk_purchase_stock_onhand_tenant FOREIGN KEY (tenant_id)
        REFERENCES public.tb_tenant (tenant_id),
    CONSTRAINT fk_purchase_stock_onhand_warehouse FOREIGN KEY (warehouse_id)
        REFERENCES public.tb_warehouse (warehouse_id),
    CONSTRAINT fk_purchase_stock_onhand_material FOREIGN KEY (material_id, tenant_id)
        REFERENCES public.tb_material_info (material_id, tenant_id),
    CONSTRAINT fk_purchase_stock_onhand_lot FOREIGN KEY (tenant_id, lot_id)
        REFERENCES public.tb_material_lot (tenant_id, lot_id),
    CONSTRAINT ck_purchase_stock_onhand_location CHECK (location_code = btrim(location_code))
);

CREATE INDEX ix_purchase_stock_onhand_tenant_material
    ON public.tb_purchase_stock_onhand (tenant_id, material_id);
CREATE INDEX ix_purchase_stock_onhand_tenant_lot
    ON public.tb_purchase_stock_onhand (tenant_id, lot_id);

COMMENT ON TABLE public.tb_purchase_stock_onhand IS '현재고(창고+Location+품목+LOT 단위). 수불 이력과 같은 트랜잭션에서 증감';
COMMENT ON COLUMN public.tb_purchase_stock_onhand.purchase_stock_onhand_id IS '현재고 ID(PK)';
COMMENT ON COLUMN public.tb_purchase_stock_onhand.tenant_id IS '테넌트 ID';
COMMENT ON COLUMN public.tb_purchase_stock_onhand.warehouse_id IS '창고 ID';
COMMENT ON COLUMN public.tb_purchase_stock_onhand.location_code IS 'Location 코드. WMS 정책 미사용이면 빈 문자열';
COMMENT ON COLUMN public.tb_purchase_stock_onhand.material_id IS '품목 ID';
COMMENT ON COLUMN public.tb_purchase_stock_onhand.lot_id IS 'LOT ID(tb_material_lot)';
COMMENT ON COLUMN public.tb_purchase_stock_onhand.stock_qty IS '현재 재고 수량. 마이너스 허용 여부는 서비스·정책에서 판단';
COMMENT ON COLUMN public.tb_purchase_stock_onhand.created_by IS '최초 등록자 로그인 ID';
COMMENT ON COLUMN public.tb_purchase_stock_onhand.created_at IS '최초 등록일시';
COMMENT ON COLUMN public.tb_purchase_stock_onhand.updated_by IS '최종 반영자 로그인 ID';
COMMENT ON COLUMN public.tb_purchase_stock_onhand.updated_at IS '최종 반영일시';

-- 3) 년월별 재고: 기초 입력·월보고·월 마감(금액은 이후 추가).
CREATE TABLE public.tb_purchase_stock_monthly (
    purchase_stock_monthly_id BIGSERIAL NOT NULL,
    tenant_id                 BIGINT NOT NULL,
    stock_month               VARCHAR(6) NOT NULL,
    warehouse_id              BIGINT NOT NULL,
    location_code             VARCHAR(50) NOT NULL DEFAULT '',
    material_id               BIGINT NOT NULL,
    lot_id                    BIGINT NOT NULL,
    begin_qty                 NUMERIC(19, 6) NOT NULL DEFAULT 0,
    in_qty                    NUMERIC(19, 6) NOT NULL DEFAULT 0,
    out_qty                   NUMERIC(19, 6) NOT NULL DEFAULT 0,
    end_qty                   NUMERIC(19, 6) NOT NULL DEFAULT 0,
    closed_at                 TIMESTAMP WITHOUT TIME ZONE,
    closed_by                 VARCHAR(100),
    created_by                VARCHAR(100),
    created_at                TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by                VARCHAR(100),
    updated_at                TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT pk_purchase_stock_monthly PRIMARY KEY (purchase_stock_monthly_id),
    CONSTRAINT uq_purchase_stock_monthly_stock_key
        UNIQUE (tenant_id, stock_month, warehouse_id, location_code, material_id, lot_id),
    CONSTRAINT fk_purchase_stock_monthly_tenant FOREIGN KEY (tenant_id)
        REFERENCES public.tb_tenant (tenant_id),
    CONSTRAINT fk_purchase_stock_monthly_warehouse FOREIGN KEY (warehouse_id)
        REFERENCES public.tb_warehouse (warehouse_id),
    CONSTRAINT fk_purchase_stock_monthly_material FOREIGN KEY (material_id, tenant_id)
        REFERENCES public.tb_material_info (material_id, tenant_id),
    CONSTRAINT fk_purchase_stock_monthly_lot FOREIGN KEY (tenant_id, lot_id)
        REFERENCES public.tb_material_lot (tenant_id, lot_id),
    CONSTRAINT ck_purchase_stock_monthly_stock_month CHECK (stock_month ~ '^[0-9]{4}(0[1-9]|1[0-2])$'),
    CONSTRAINT ck_purchase_stock_monthly_in_out CHECK (in_qty >= 0 AND out_qty >= 0),
    CONSTRAINT ck_purchase_stock_monthly_balance CHECK (end_qty = begin_qty + in_qty - out_qty),
    CONSTRAINT ck_purchase_stock_monthly_closed CHECK ((closed_at IS NULL) = (closed_by IS NULL)),
    CONSTRAINT ck_purchase_stock_monthly_location CHECK (location_code = btrim(location_code))
);

CREATE INDEX ix_purchase_stock_monthly_tenant_material
    ON public.tb_purchase_stock_monthly (tenant_id, material_id, stock_month);

COMMENT ON TABLE public.tb_purchase_stock_monthly IS '년월별 재고(기초·입고·출고·기말). 기초재고 입력, 월보고, 월 마감에 사용';
COMMENT ON COLUMN public.tb_purchase_stock_monthly.purchase_stock_monthly_id IS '년월별 재고 ID(PK)';
COMMENT ON COLUMN public.tb_purchase_stock_monthly.tenant_id IS '테넌트 ID';
COMMENT ON COLUMN public.tb_purchase_stock_monthly.stock_month IS '재고 년월(YYYYMM)';
COMMENT ON COLUMN public.tb_purchase_stock_monthly.warehouse_id IS '창고 ID';
COMMENT ON COLUMN public.tb_purchase_stock_monthly.location_code IS 'Location 코드. WMS 정책 미사용이면 빈 문자열';
COMMENT ON COLUMN public.tb_purchase_stock_monthly.material_id IS '품목 ID';
COMMENT ON COLUMN public.tb_purchase_stock_monthly.lot_id IS 'LOT ID(tb_material_lot)';
COMMENT ON COLUMN public.tb_purchase_stock_monthly.begin_qty IS '월 기초 수량(전월 기말 또는 기초재고 입력)';
COMMENT ON COLUMN public.tb_purchase_stock_monthly.in_qty IS '월 입고 수량 합계(증가 유형)';
COMMENT ON COLUMN public.tb_purchase_stock_monthly.out_qty IS '월 출고 수량 합계(감소 유형)';
COMMENT ON COLUMN public.tb_purchase_stock_monthly.end_qty IS '월 기말 수량 = 기초 + 입고 - 출고';
COMMENT ON COLUMN public.tb_purchase_stock_monthly.closed_at IS '월 마감 일시. 마감된 월의 수불일자로는 입출 불가';
COMMENT ON COLUMN public.tb_purchase_stock_monthly.closed_by IS '월 마감자 로그인 ID';
COMMENT ON COLUMN public.tb_purchase_stock_monthly.created_by IS '등록자 로그인 ID';
COMMENT ON COLUMN public.tb_purchase_stock_monthly.created_at IS '등록일시';
COMMENT ON COLUMN public.tb_purchase_stock_monthly.updated_by IS '최종 수정자 로그인 ID';
COMMENT ON COLUMN public.tb_purchase_stock_monthly.updated_at IS '최종 수정일시';

COMMIT;
