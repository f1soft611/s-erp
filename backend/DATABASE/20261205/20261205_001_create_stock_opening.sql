-- 20261205_001 기초재고 문서 테이블 생성(tb_stock_opening_hd, tb_stock_opening_dt)
-- 목적: 기초재고를 문서(헤더·상세)로 입력·수정·취소하기 위한 테이블. 재고 반영은 기존 tb_stock_ledger/tb_stock_onhand를 서비스가 갱신한다.
-- 근거: docs/spec/20261205/20261205_001_기초재고입력_상세사양서.md 4절
-- 대상 테이블: tb_stock_opening_hd, tb_stock_opening_dt (신규). 기존 테이블 구조는 바꾸지 않는다.
-- 영향 범위: 신규 테이블 2개뿐. 기존 데이터·화면에 영향 없음.
-- 선행: 20261202_002(tb_material_lot), 20261202_003·004(tb_stock_*), 20261204_014(tb_warehouse_location)
-- 읽기 전용 MCP 확인(2026-12-05, s-erp_central_dev): tb_stock_opening_* 없음. tb_material_info UNIQUE (material_id, tenant_id),
--   tb_material_lot UNIQUE (tenant_id, lot_id), tb_warehouse_location UNIQUE (tenant_id, warehouse_id, location_code).
-- rollback: db/migrations/20261205_1100_create_stock_opening_rollback.sql (기초재고 이력이 있으면 중단)
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF to_regclass('public.tb_stock_opening_hd') IS NOT NULL OR to_regclass('public.tb_stock_opening_dt') IS NOT NULL THEN
        RAISE EXCEPTION '기초재고 테이블이 이미 있습니다. 기존 구조를 확인하십시오.';
    END IF;
    IF to_regclass('public.tb_tenant') IS NULL OR to_regclass('public.tb_material_info') IS NULL
       OR to_regclass('public.tb_warehouse') IS NULL OR to_regclass('public.tb_warehouse_location') IS NULL
       OR to_regclass('public.tb_material_lot') IS NULL OR to_regclass('public.tb_stock_ledger') IS NULL THEN
        RAISE EXCEPTION '선행 테이블(tb_tenant, tb_material_info, tb_warehouse, tb_warehouse_location, tb_material_lot, tb_stock_ledger)이 없습니다.';
    END IF;
END
$preflight$;

-- 1) 헤더
CREATE TABLE public.tb_stock_opening_hd (
    stock_opening_id  BIGSERIAL NOT NULL,
    tenant_id         BIGINT NOT NULL,
    opening_no        VARCHAR(30) NOT NULL,
    opening_dt        DATE NOT NULL,
    remark            VARCHAR(500),
    use_at            CHAR(1) NOT NULL DEFAULT 'Y',
    created_by        VARCHAR(100),
    created_at        TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by        VARCHAR(100),
    updated_at        TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT pk_stock_opening_hd PRIMARY KEY (stock_opening_id),
    CONSTRAINT uq_stock_opening_hd_no UNIQUE (tenant_id, opening_no),
    CONSTRAINT uq_stock_opening_hd_tenant_id UNIQUE (stock_opening_id, tenant_id),
    CONSTRAINT ck_stock_opening_hd_use_at CHECK (use_at IN ('Y', 'N')),
    CONSTRAINT fk_stock_opening_hd_tenant FOREIGN KEY (tenant_id)
        REFERENCES public.tb_tenant (tenant_id)
);

CREATE INDEX ix_stock_opening_hd_date ON public.tb_stock_opening_hd (tenant_id, opening_dt);

COMMENT ON TABLE public.tb_stock_opening_hd IS '기초재고 문서 헤더. 저장 시 상세 행마다 OPENING 수불 이력·현재고를 늘리고, 수정·취소는 반대분개로 처리한다';
COMMENT ON COLUMN public.tb_stock_opening_hd.stock_opening_id IS '기초재고 ID(PK)';
COMMENT ON COLUMN public.tb_stock_opening_hd.tenant_id IS '테넌트 ID';
COMMENT ON COLUMN public.tb_stock_opening_hd.opening_no IS '기초재고 번호(SB-YYYYMMDD-NNNN). 수불 이력의 source_no';
COMMENT ON COLUMN public.tb_stock_opening_hd.opening_dt IS '기준일. 수불 이력의 수불일자';
COMMENT ON COLUMN public.tb_stock_opening_hd.remark IS '비고';
COMMENT ON COLUMN public.tb_stock_opening_hd.use_at IS '사용 여부(Y 정상 / N 취소)';
COMMENT ON COLUMN public.tb_stock_opening_hd.created_by IS '등록자 로그인 ID';
COMMENT ON COLUMN public.tb_stock_opening_hd.created_at IS '등록일시';
COMMENT ON COLUMN public.tb_stock_opening_hd.updated_by IS '수정자 로그인 ID';
COMMENT ON COLUMN public.tb_stock_opening_hd.updated_at IS '수정일시';

-- 2) 상세
CREATE TABLE public.tb_stock_opening_dt (
    stock_opening_detail_id  BIGSERIAL NOT NULL,
    stock_opening_id         BIGINT NOT NULL,
    tenant_id                BIGINT NOT NULL,
    line_no                  INTEGER NOT NULL,
    material_id              BIGINT NOT NULL,
    warehouse_id             BIGINT NOT NULL,
    location_code            VARCHAR(50) NOT NULL DEFAULT '',
    opening_qty              NUMERIC NOT NULL,
    manufacture_dt           DATE,
    expire_dt                DATE,
    lot_id                   BIGINT NOT NULL,
    lot_no                   VARCHAR(50) NOT NULL,
    remark                   VARCHAR(500),
    created_by               VARCHAR(100),
    created_at               TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by               VARCHAR(100),
    updated_at               TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT pk_stock_opening_dt PRIMARY KEY (stock_opening_detail_id),
    CONSTRAINT uq_stock_opening_dt_line UNIQUE (stock_opening_id, line_no),
    CONSTRAINT fk_stock_opening_dt_header FOREIGN KEY (stock_opening_id, tenant_id)
        REFERENCES public.tb_stock_opening_hd (stock_opening_id, tenant_id) ON DELETE CASCADE,
    CONSTRAINT fk_stock_opening_dt_material FOREIGN KEY (material_id, tenant_id)
        REFERENCES public.tb_material_info (material_id, tenant_id),
    CONSTRAINT fk_stock_opening_dt_warehouse FOREIGN KEY (warehouse_id)
        REFERENCES public.tb_warehouse (warehouse_id),
    CONSTRAINT fk_stock_opening_dt_location FOREIGN KEY (tenant_id, warehouse_id, location_code)
        REFERENCES public.tb_warehouse_location (tenant_id, warehouse_id, location_code),
    CONSTRAINT fk_stock_opening_dt_lot FOREIGN KEY (tenant_id, lot_id)
        REFERENCES public.tb_material_lot (tenant_id, lot_id),
    CONSTRAINT ck_stock_opening_dt_line CHECK (line_no > 0),
    CONSTRAINT ck_stock_opening_dt_qty CHECK (opening_qty > 0),
    CONSTRAINT ck_stock_opening_dt_location CHECK (location_code = btrim(location_code))
);

CREATE INDEX ix_stock_opening_dt_material ON public.tb_stock_opening_dt (tenant_id, material_id);
CREATE INDEX ix_stock_opening_dt_warehouse ON public.tb_stock_opening_dt (tenant_id, warehouse_id);

COMMENT ON TABLE public.tb_stock_opening_dt IS '기초재고 상세(품목·창고·Location·LOT별 수량). 행마다 OPENING 수불 이력이 하나씩 대응';
COMMENT ON COLUMN public.tb_stock_opening_dt.stock_opening_detail_id IS '기초재고 상세 ID(PK). 수불 이력의 source_detail_id';
COMMENT ON COLUMN public.tb_stock_opening_dt.stock_opening_id IS '기초재고 헤더 ID';
COMMENT ON COLUMN public.tb_stock_opening_dt.tenant_id IS '테넌트 ID';
COMMENT ON COLUMN public.tb_stock_opening_dt.line_no IS '순번(1부터)';
COMMENT ON COLUMN public.tb_stock_opening_dt.material_id IS '품목 ID. 저장 후 변경 불가(서비스 규칙)';
COMMENT ON COLUMN public.tb_stock_opening_dt.warehouse_id IS '창고 ID';
COMMENT ON COLUMN public.tb_stock_opening_dt.location_code IS 'Location 코드. 미지정은 빈 문자열(tb_warehouse_location FK)';
COMMENT ON COLUMN public.tb_stock_opening_dt.opening_qty IS '기초재고 수량(0보다 큼)';
COMMENT ON COLUMN public.tb_stock_opening_dt.manufacture_dt IS '제조일. LOT 관리 품목의 소비기한 계산에 사용. 저장 후 변경 불가(서비스 규칙)';
COMMENT ON COLUMN public.tb_stock_opening_dt.expire_dt IS '발급된 LOT의 소비기한(조회용 사본)';
COMMENT ON COLUMN public.tb_stock_opening_dt.lot_id IS '발급된 LOT ID';
COMMENT ON COLUMN public.tb_stock_opening_dt.lot_no IS '발급된 LOT 번호(조회용 사본)';
COMMENT ON COLUMN public.tb_stock_opening_dt.remark IS '비고';
COMMENT ON COLUMN public.tb_stock_opening_dt.created_by IS '등록자 로그인 ID';
COMMENT ON COLUMN public.tb_stock_opening_dt.created_at IS '등록일시';
COMMENT ON COLUMN public.tb_stock_opening_dt.updated_by IS '수정자 로그인 ID';
COMMENT ON COLUMN public.tb_stock_opening_dt.updated_at IS '수정일시';

COMMIT;

-- 확인(읽기 전용)
-- SELECT table_name FROM information_schema.tables WHERE table_name IN ('tb_stock_opening_hd','tb_stock_opening_dt');
-- SELECT conrelid::regclass, conname FROM pg_constraint WHERE conrelid IN ('tb_stock_opening_hd'::regclass,'tb_stock_opening_dt'::regclass);
