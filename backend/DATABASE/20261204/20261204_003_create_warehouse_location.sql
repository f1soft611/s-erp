-- 20261204_003 창고 Location 마스터·품목 기본 보관위치 생성, 미지정 행 일괄 생성, 재고·가입고·입고 Location FK
-- 근거: docs/spec/20261204/20261204_003_창고Location_품목기본위치_상세사양서.md (2.1~2.4)
-- 읽기 전용 MCP 확인(2026-12-04, s-erp_central_dev):
--   Location 마스터 없음. tb_warehouse PK (warehouse_id), 창고 10개.
--   tb_material_info UNIQUE (material_id, tenant_id).
--   tb_stock_ledger/onhand/monthly 0행, location_code varchar(50) NOT NULL DEFAULT '' (FK 없음).
--   tb_purchase_receipt_dt 54행, location_code 없음, 입고 상세와 창고의 테넌트 불일치 0건.
--   tb_purchase_arrival_dt 75행, location_code 없음, 가입고 상세와 창고의 테넌트 불일치 0건.
-- 선행: 20261202_002(tb_material_lot), 20261202_003·004(tb_stock_*). 대상 DB를 확인한 뒤 한 번만 실행한다.
-- 이미 적용된 DB에서 다시 실행하면 preflight에서 중단하며 아무것도 바꾸지 않는다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF to_regclass('public.tb_warehouse_location') IS NOT NULL
       OR to_regclass('public.tb_warehouse_location_material') IS NOT NULL THEN
        RAISE EXCEPTION 'Location 테이블이 이미 있습니다. 기존 구조를 확인하십시오.';
    END IF;
    IF to_regclass('public.tb_warehouse') IS NULL OR to_regclass('public.tb_material_info') IS NULL
       OR to_regclass('public.tb_tenant') IS NULL OR to_regclass('public.tb_purchase_receipt_dt') IS NULL
       OR to_regclass('public.tb_stock_ledger') IS NULL OR to_regclass('public.tb_stock_onhand') IS NULL
       OR to_regclass('public.tb_stock_monthly') IS NULL THEN
        RAISE EXCEPTION '선행 테이블(tb_tenant, tb_warehouse, tb_material_info, tb_purchase_receipt_dt, tb_stock_*)이 없습니다.';
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = 'tb_purchase_receipt_dt'
                  AND column_name = 'location_code') THEN
        RAISE EXCEPTION 'tb_purchase_receipt_dt.location_code가 이미 있습니다.';
    END IF;
    IF to_regclass('public.tb_purchase_arrival_dt') IS NULL THEN
        RAISE EXCEPTION '선행 테이블 tb_purchase_arrival_dt가 없습니다.';
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = 'tb_purchase_arrival_dt'
                  AND column_name = 'location_code') THEN
        RAISE EXCEPTION 'tb_purchase_arrival_dt.location_code가 이미 있습니다.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.tb_purchase_arrival_dt d
                 JOIN public.tb_warehouse w ON w.warehouse_id = d.warehouse_id
                WHERE w.tenant_id <> d.tenant_id) THEN
        RAISE EXCEPTION '가입고 상세와 창고의 테넌트가 다른 행이 있습니다. 데이터를 먼저 정리하십시오.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.tb_purchase_receipt_dt d
                 JOIN public.tb_warehouse w ON w.warehouse_id = d.warehouse_id
                WHERE w.tenant_id <> d.tenant_id) THEN
        RAISE EXCEPTION '입고 상세와 창고의 테넌트가 다른 행이 있습니다. 데이터를 먼저 정리하십시오.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.tb_stock_ledger l JOIN public.tb_warehouse w ON w.warehouse_id = l.warehouse_id WHERE w.tenant_id <> l.tenant_id)
       OR EXISTS (SELECT 1 FROM public.tb_stock_onhand o JOIN public.tb_warehouse w ON w.warehouse_id = o.warehouse_id WHERE w.tenant_id <> o.tenant_id)
       OR EXISTS (SELECT 1 FROM public.tb_stock_monthly m JOIN public.tb_warehouse w ON w.warehouse_id = m.warehouse_id WHERE w.tenant_id <> m.tenant_id) THEN
        RAISE EXCEPTION '재고 테이블과 창고의 테넌트가 다른 행이 있습니다. 데이터를 먼저 정리하십시오.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.tb_stock_ledger WHERE location_code <> '')
       OR EXISTS (SELECT 1 FROM public.tb_stock_onhand WHERE location_code <> '')
       OR EXISTS (SELECT 1 FROM public.tb_stock_monthly WHERE location_code <> '') THEN
        RAISE EXCEPTION '마스터에 없는 Location 코드를 가진 재고 행이 있습니다. FK를 걸기 전에 확인하십시오.';
    END IF;
END
$preflight$;

-- 1) Location 마스터. 창고별 단일 코드. location_code=''는 창고별 "미지정" 시스템 행이다.
CREATE TABLE public.tb_warehouse_location (
    location_id     BIGSERIAL NOT NULL,
    tenant_id       BIGINT NOT NULL,
    warehouse_id    BIGINT NOT NULL,
    location_code   VARCHAR(50) NOT NULL,
    location_name   VARCHAR(100) NOT NULL,
    system_at       CHAR(1) NOT NULL DEFAULT 'N',
    use_at          CHAR(1) NOT NULL DEFAULT 'Y',
    sort_order      INTEGER NOT NULL DEFAULT 0,
    remark          VARCHAR(500),
    created_by      BIGINT,
    created_at      TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by      BIGINT,
    updated_at      TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT pk_warehouse_location PRIMARY KEY (location_id),
    CONSTRAINT fk_warehouse_location_tenant FOREIGN KEY (tenant_id)
        REFERENCES public.tb_tenant (tenant_id) ON DELETE CASCADE,
    CONSTRAINT fk_warehouse_location_warehouse FOREIGN KEY (warehouse_id)
        REFERENCES public.tb_warehouse (warehouse_id),
    CONSTRAINT uq_warehouse_location_key UNIQUE (tenant_id, warehouse_id, location_code),
    CONSTRAINT ck_warehouse_location_code_trim CHECK (location_code = btrim(location_code)),
    CONSTRAINT ck_warehouse_location_system CHECK ((system_at = 'Y') = (location_code = '')),
    CONSTRAINT ck_warehouse_location_system_use CHECK (system_at = 'N' OR use_at = 'Y'),
    CONSTRAINT ck_warehouse_location_yn CHECK (system_at IN ('Y', 'N') AND use_at IN ('Y', 'N'))
);

CREATE INDEX ix_warehouse_location_list
    ON public.tb_warehouse_location (tenant_id, warehouse_id, sort_order, location_code);

COMMENT ON TABLE public.tb_warehouse_location IS '창고 Location 마스터. 창고별 단일 코드, location_code=''''는 창고별 미지정 시스템 행';
COMMENT ON COLUMN public.tb_warehouse_location.location_id IS 'Location ID(PK)';
COMMENT ON COLUMN public.tb_warehouse_location.tenant_id IS '테넌트 ID';
COMMENT ON COLUMN public.tb_warehouse_location.warehouse_id IS '창고 ID. 테넌트 일치는 서비스가 검증';
COMMENT ON COLUMN public.tb_warehouse_location.location_code IS 'Location 코드(창고 안 고유). 미지정 시스템 행은 빈 문자열. 생성 후 변경 불가(재고·입고 FK 대상)';
COMMENT ON COLUMN public.tb_warehouse_location.location_name IS 'Location 이름. 미지정 시스템 행은 "미지정"';
COMMENT ON COLUMN public.tb_warehouse_location.system_at IS '미지정 시스템 행 여부(Y/N). Y는 수정·삭제·품목 지정 불가';
COMMENT ON COLUMN public.tb_warehouse_location.use_at IS '사용 여부(Y/N). N은 추가 입고만 불가하고 재고 조회·사용은 가능';
COMMENT ON COLUMN public.tb_warehouse_location.sort_order IS '정렬 순서';
COMMENT ON COLUMN public.tb_warehouse_location.remark IS '비고';
COMMENT ON COLUMN public.tb_warehouse_location.created_by IS '등록자 사용자 ID(tb_warehouse와 같은 방식)';
COMMENT ON COLUMN public.tb_warehouse_location.created_at IS '등록일시';
COMMENT ON COLUMN public.tb_warehouse_location.updated_by IS '수정자 사용자 ID';
COMMENT ON COLUMN public.tb_warehouse_location.updated_at IS '수정일시';

-- 2) 품목 지정(보관위치). 한 품목을 여러 Location에 지정할 수 있고, 기본 위치는 품목+창고당 1개다.
CREATE TABLE public.tb_warehouse_location_material (
    location_material_id  BIGSERIAL NOT NULL,
    tenant_id             BIGINT NOT NULL,
    warehouse_id          BIGINT NOT NULL,
    location_code         VARCHAR(50) NOT NULL,
    material_id           BIGINT NOT NULL,
    default_at            CHAR(1) NOT NULL DEFAULT 'N',
    created_by            BIGINT,
    created_at            TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by            BIGINT,
    updated_at            TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT pk_warehouse_location_material PRIMARY KEY (location_material_id),
    CONSTRAINT fk_location_material_location FOREIGN KEY (tenant_id, warehouse_id, location_code)
        REFERENCES public.tb_warehouse_location (tenant_id, warehouse_id, location_code),
    CONSTRAINT fk_location_material_material FOREIGN KEY (material_id, tenant_id)
        REFERENCES public.tb_material_info (material_id, tenant_id),
    CONSTRAINT uq_location_material UNIQUE (tenant_id, warehouse_id, location_code, material_id),
    CONSTRAINT ck_location_material_not_unassigned CHECK (location_code <> ''),
    CONSTRAINT ck_location_material_default_yn CHECK (default_at IN ('Y', 'N'))
);

CREATE UNIQUE INDEX uq_location_material_default
    ON public.tb_warehouse_location_material (tenant_id, warehouse_id, material_id)
    WHERE default_at = 'Y';
CREATE INDEX ix_location_material_material
    ON public.tb_warehouse_location_material (tenant_id, material_id);

COMMENT ON TABLE public.tb_warehouse_location_material IS '품목 보관위치 지정. 품목+창고당 기본 위치 1개(부분 UNIQUE), 보관위치는 여러 개';
COMMENT ON COLUMN public.tb_warehouse_location_material.location_material_id IS '품목 지정 ID(PK)';
COMMENT ON COLUMN public.tb_warehouse_location_material.tenant_id IS '테넌트 ID';
COMMENT ON COLUMN public.tb_warehouse_location_material.warehouse_id IS '창고 ID';
COMMENT ON COLUMN public.tb_warehouse_location_material.location_code IS 'Location 코드. 미지정('''')은 지정 불가';
COMMENT ON COLUMN public.tb_warehouse_location_material.material_id IS '품목 ID';
COMMENT ON COLUMN public.tb_warehouse_location_material.default_at IS '기본 위치 여부(Y/N). 입고 시 자동 설정';
COMMENT ON COLUMN public.tb_warehouse_location_material.created_by IS '등록자 사용자 ID';
COMMENT ON COLUMN public.tb_warehouse_location_material.created_at IS '등록일시';
COMMENT ON COLUMN public.tb_warehouse_location_material.updated_by IS '수정자 사용자 ID';
COMMENT ON COLUMN public.tb_warehouse_location_material.updated_at IS '수정일시';

-- 3) 모든 창고에 미지정 시스템 행을 만든다(사용 여부 무관).
INSERT INTO public.tb_warehouse_location
    (tenant_id, warehouse_id, location_code, location_name, system_at, use_at, sort_order)
SELECT w.tenant_id, w.warehouse_id, '', '미지정', 'Y', 'Y', 0
  FROM public.tb_warehouse w
ON CONFLICT (tenant_id, warehouse_id, location_code) DO NOTHING;

-- 4) 가입고·입고 상세 Location 컬럼. 기존 행은 미지정('')이 된다.
ALTER TABLE public.tb_purchase_arrival_dt
    ADD COLUMN location_code VARCHAR(50) NOT NULL DEFAULT '';
ALTER TABLE public.tb_purchase_arrival_dt
    ADD CONSTRAINT ck_purchase_arrival_dt_location CHECK (location_code = btrim(location_code));
COMMENT ON COLUMN public.tb_purchase_arrival_dt.location_code IS '입고 예정 Location 코드. 미지정은 빈 문자열(tb_warehouse_location FK). 무검사 자동 입고·수입검사 후 입고의 초기값';

ALTER TABLE public.tb_purchase_receipt_dt
    ADD COLUMN location_code VARCHAR(50) NOT NULL DEFAULT '';
ALTER TABLE public.tb_purchase_receipt_dt
    ADD CONSTRAINT ck_purchase_receipt_dt_location CHECK (location_code = btrim(location_code));
COMMENT ON COLUMN public.tb_purchase_receipt_dt.location_code IS '입고 Location 코드. 미지정은 빈 문자열(tb_warehouse_location FK)';

-- 5) 재고 3단·가입고·입고 상세 → Location 마스터 FK
ALTER TABLE public.tb_stock_ledger
    ADD CONSTRAINT fk_stock_ledger_location FOREIGN KEY (tenant_id, warehouse_id, location_code)
        REFERENCES public.tb_warehouse_location (tenant_id, warehouse_id, location_code);
ALTER TABLE public.tb_stock_onhand
    ADD CONSTRAINT fk_stock_onhand_location FOREIGN KEY (tenant_id, warehouse_id, location_code)
        REFERENCES public.tb_warehouse_location (tenant_id, warehouse_id, location_code);
ALTER TABLE public.tb_stock_monthly
    ADD CONSTRAINT fk_stock_monthly_location FOREIGN KEY (tenant_id, warehouse_id, location_code)
        REFERENCES public.tb_warehouse_location (tenant_id, warehouse_id, location_code);
ALTER TABLE public.tb_purchase_arrival_dt
    ADD CONSTRAINT fk_purchase_arrival_dt_location FOREIGN KEY (tenant_id, warehouse_id, location_code)
        REFERENCES public.tb_warehouse_location (tenant_id, warehouse_id, location_code);
ALTER TABLE public.tb_purchase_receipt_dt
    ADD CONSTRAINT fk_purchase_receipt_dt_location FOREIGN KEY (tenant_id, warehouse_id, location_code)
        REFERENCES public.tb_warehouse_location (tenant_id, warehouse_id, location_code);

-- 6) 검증: 모든 창고에 미지정 행이 있어야 한다.
DO $verify$
DECLARE
    missing_count BIGINT;
BEGIN
    SELECT count(*) INTO missing_count
      FROM public.tb_warehouse w
     WHERE NOT EXISTS (SELECT 1 FROM public.tb_warehouse_location l
                        WHERE l.tenant_id = w.tenant_id AND l.warehouse_id = w.warehouse_id
                          AND l.location_code = '');
    IF missing_count <> 0 THEN
        RAISE EXCEPTION '미지정 Location이 없는 창고가 % 개 있습니다.', missing_count;
    END IF;
END
$verify$;

COMMIT;

-- 적용 후 확인 쿼리(읽기 전용)
-- SELECT count(*) FROM tb_warehouse;                                   -- 창고 수
-- SELECT count(*) FROM tb_warehouse_location WHERE system_at = 'Y';    -- 위와 같아야 함
-- SELECT count(*) FROM tb_purchase_receipt_dt WHERE location_code = ''; -- 기존 입고 상세 전체
-- SELECT count(*) FROM tb_purchase_arrival_dt WHERE location_code = ''; -- 기존 가입고 상세 전체
