-- 20261210_001 생산지시등록 신규 테이블 생성 (포장계획/배치/BOM 소요량, hd 테이블 없음)
-- 근거: docs/spec/20261210/20261210_001_생산지시등록_상세사양서.md 1.2~1.6
-- 읽기 전용 MCP 확인(2026-12-10, s-erp_central_dev):
--   대상 5개 테이블 없음. tb_material_info UNIQUE(material_id, tenant_id), tb_sales_order_hd UNIQUE(sales_order_id, tenant_id),
--   tb_sales_order_dt PK(sales_order_detail_id)만 있음(tenant 복합 unique 없음), tb_customer_info UNIQUE(customer_id, tenant_id).
--   기존 생산관리(PRODUCTION) 모듈(module_id는 menu 스크립트에서 재조회) 산하에 이름이 겹치는 테이블 없음
--   (기존 tb_process/tb_process_group은 공정 마스터로 무관한 테이블 — 그래서 이번 "배치" 개념은 tb_production_process_* 가 아니라 tb_production_batch_* 로 이름 지었다).
-- 영향 범위: 신규 테이블만 생성. 기존 테이블 변경 없음.
-- 선행 스크립트: 없음 (단, 20261210_1600 과 같이 적용 순서를 지킬 필요는 없다 — 서로 독립)
-- 롤백: 20261210_1601_create_production_order_tables_rollback.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF to_regclass('public.tb_production_package_dt') IS NOT NULL
       OR to_regclass('public.tb_production_batch_dt') IS NOT NULL
       OR to_regclass('public.tb_production_package_batch_link_dt') IS NOT NULL
       OR to_regclass('public.tb_production_batch_material_dt') IS NOT NULL
       OR to_regclass('public.tb_production_package_material_dt') IS NOT NULL THEN
        RAISE EXCEPTION '생산지시 테이블이 이미 있습니다. 기존 구조를 확인하십시오.';
    END IF;
    IF to_regclass('public.tb_tenant') IS NULL OR to_regclass('public.tb_material_info') IS NULL
       OR to_regclass('public.tb_sales_order_hd') IS NULL OR to_regclass('public.tb_sales_order_dt') IS NULL
       OR to_regclass('public.tb_customer_info') IS NULL THEN
        RAISE EXCEPTION '선행 테이블(tb_tenant, tb_material_info, tb_sales_order_hd/dt, tb_customer_info)이 없습니다.';
    END IF;
END
$preflight$;

-- 1) 포장계획(완제품, EA). 헤더(hd) 없이 행마다 독립 문서번호(PP).
CREATE TABLE public.tb_production_package_dt (
    production_package_id    BIGSERIAL NOT NULL,
    tenant_id                 BIGINT NOT NULL,
    package_no                VARCHAR(30) NOT NULL,
    production_dt             DATE NOT NULL,
    material_id                BIGINT NOT NULL,
    group_material_id          BIGINT,
    source_type                VARCHAR(20) NOT NULL,
    sales_order_id             BIGINT,
    sales_order_detail_id      BIGINT,
    customer_id                BIGINT,
    qty_ea                     NUMERIC(19, 4) NOT NULL,
    delivery_dt                DATE,
    remark                     VARCHAR(500),
    use_at                     CHAR(1) NOT NULL DEFAULT 'Y',
    created_by                 VARCHAR(100),
    created_at                 TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by                 VARCHAR(100),
    updated_at                 TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT pk_production_package_dt PRIMARY KEY (production_package_id),
    CONSTRAINT uq_production_package_dt_no UNIQUE (tenant_id, package_no),
    CONSTRAINT fk_production_package_dt_tenant FOREIGN KEY (tenant_id)
        REFERENCES public.tb_tenant (tenant_id),
    CONSTRAINT fk_production_package_dt_material FOREIGN KEY (material_id, tenant_id)
        REFERENCES public.tb_material_info (material_id, tenant_id),
    CONSTRAINT fk_production_package_dt_group_material FOREIGN KEY (group_material_id, tenant_id)
        REFERENCES public.tb_material_info (material_id, tenant_id),
    CONSTRAINT fk_production_package_dt_sales_order FOREIGN KEY (sales_order_id, tenant_id)
        REFERENCES public.tb_sales_order_hd (sales_order_id, tenant_id),
    CONSTRAINT fk_production_package_dt_sales_order_detail FOREIGN KEY (sales_order_detail_id)
        REFERENCES public.tb_sales_order_dt (sales_order_detail_id),
    CONSTRAINT fk_production_package_dt_customer FOREIGN KEY (customer_id, tenant_id)
        REFERENCES public.tb_customer_info (customer_id, tenant_id),
    CONSTRAINT ck_production_package_dt_source_type CHECK (source_type IN ('SALES_ORDER', 'DIRECT')),
    CONSTRAINT ck_production_package_dt_source_consistency CHECK (
        (source_type = 'SALES_ORDER' AND sales_order_id IS NOT NULL AND sales_order_detail_id IS NOT NULL)
        OR (source_type = 'DIRECT' AND sales_order_id IS NULL AND sales_order_detail_id IS NULL)
    ),
    CONSTRAINT ck_production_package_dt_qty_ea CHECK (qty_ea > 0),
    CONSTRAINT ck_production_package_dt_use_at CHECK (use_at IN ('Y', 'N'))
);

CREATE INDEX ix_production_package_dt_tenant_dt
    ON public.tb_production_package_dt (tenant_id, production_dt);
CREATE INDEX ix_production_package_dt_group_material
    ON public.tb_production_package_dt (tenant_id, group_material_id);
CREATE INDEX ix_production_package_dt_material
    ON public.tb_production_package_dt (tenant_id, material_id);

COMMENT ON TABLE public.tb_production_package_dt IS '생산지시 포장계획(완제품, EA). 수주참조 또는 직접선택, 행마다 독립 문서번호(PP)';
COMMENT ON COLUMN public.tb_production_package_dt.production_package_id IS '포장계획 ID(PK)';
COMMENT ON COLUMN public.tb_production_package_dt.package_no IS '문서번호 PP-YYYYMMDD-NNNN';
COMMENT ON COLUMN public.tb_production_package_dt.production_dt IS '생산일자';
COMMENT ON COLUMN public.tb_production_package_dt.material_id IS '완제품(품규) ID';
COMMENT ON COLUMN public.tb_production_package_dt.group_material_id IS '품군(반제품) ID. material_id.parent_material_id를 저장 시 복사(그리드 그룹핑용 비정규화)';
COMMENT ON COLUMN public.tb_production_package_dt.source_type IS '출처: SALES_ORDER(수주참조) / DIRECT(직접선택)';
COMMENT ON COLUMN public.tb_production_package_dt.sales_order_id IS '수주참조일 때 수주 헤더 ID(영업 모듈 테이블 읽기 전용 참조)';
COMMENT ON COLUMN public.tb_production_package_dt.sales_order_detail_id IS '수주참조일 때 수주 상세 ID';
COMMENT ON COLUMN public.tb_production_package_dt.customer_id IS '고객명 표시용(수주참조 시 수주의 거래처 복사)';
COMMENT ON COLUMN public.tb_production_package_dt.qty_ea IS '생산량(EA)';
COMMENT ON COLUMN public.tb_production_package_dt.delivery_dt IS '납기일';
COMMENT ON COLUMN public.tb_production_package_dt.use_at IS 'Y 정상 / N 취소. 연결된 배치가 있으면 N 처리 불가(서비스에서 검증)';
COMMENT ON COLUMN public.tb_production_package_dt.created_by IS '등록자 로그인 ID';
COMMENT ON COLUMN public.tb_production_package_dt.created_at IS '등록일시';
COMMENT ON COLUMN public.tb_production_package_dt.updated_by IS '최종 수정자 로그인 ID';
COMMENT ON COLUMN public.tb_production_package_dt.updated_at IS '최종 수정일시';

-- 2) 배합(공정)계획/배치(품군=반제품, 판 단위). MES 용어는 "공정계획"이나,
--    기존 공정 마스터(tb_process 등)와 영문 식별자가 겹치지 않도록 "batch"로 명명한다.
CREATE TABLE public.tb_production_batch_dt (
    production_batch_id      BIGSERIAL NOT NULL,
    tenant_id                 BIGINT NOT NULL,
    batch_no                  VARCHAR(30) NOT NULL,
    production_dt             DATE NOT NULL,
    group_material_id          BIGINT NOT NULL,
    batch_seq                  INTEGER NOT NULL,
    plate_count                NUMERIC(19, 4) NOT NULL,
    remark                     VARCHAR(500),
    use_at                     CHAR(1) NOT NULL DEFAULT 'Y',
    created_by                 VARCHAR(100),
    created_at                 TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by                 VARCHAR(100),
    updated_at                 TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT pk_production_batch_dt PRIMARY KEY (production_batch_id),
    CONSTRAINT uq_production_batch_dt_no UNIQUE (tenant_id, batch_no),
    CONSTRAINT fk_production_batch_dt_tenant FOREIGN KEY (tenant_id)
        REFERENCES public.tb_tenant (tenant_id),
    CONSTRAINT fk_production_batch_dt_group_material FOREIGN KEY (group_material_id, tenant_id)
        REFERENCES public.tb_material_info (material_id, tenant_id),
    CONSTRAINT ck_production_batch_dt_batch_seq CHECK (batch_seq > 0),
    CONSTRAINT ck_production_batch_dt_plate_count CHECK (plate_count > 0),
    CONSTRAINT ck_production_batch_dt_use_at CHECK (use_at IN ('Y', 'N'))
);

CREATE INDEX ix_production_batch_dt_tenant_dt
    ON public.tb_production_batch_dt (tenant_id, production_dt);
CREATE INDEX ix_production_batch_dt_group_material
    ON public.tb_production_batch_dt (tenant_id, group_material_id);

COMMENT ON TABLE public.tb_production_batch_dt IS '생산지시 배합(공정)계획/배치(품군=반제품, 판 단위). 행마다 독립 문서번호(PB)';
COMMENT ON COLUMN public.tb_production_batch_dt.production_batch_id IS '배치 ID(PK)';
COMMENT ON COLUMN public.tb_production_batch_dt.batch_no IS '문서번호 PB-YYYYMMDD-NNNN';
COMMENT ON COLUMN public.tb_production_batch_dt.production_dt IS '생산일자';
COMMENT ON COLUMN public.tb_production_batch_dt.group_material_id IS '품군(반제품) ID';
COMMENT ON COLUMN public.tb_production_batch_dt.batch_seq IS '같은 생성 작업에서 나온 배치 순번(표시용, 1부터)';
COMMENT ON COLUMN public.tb_production_batch_dt.plate_count IS '이 배치의 판수';
COMMENT ON COLUMN public.tb_production_batch_dt.use_at IS 'Y 정상 / N 취소(취소 시 링크·소요량도 함께 정리)';
COMMENT ON COLUMN public.tb_production_batch_dt.created_by IS '등록자 로그인 ID';
COMMENT ON COLUMN public.tb_production_batch_dt.created_at IS '등록일시';
COMMENT ON COLUMN public.tb_production_batch_dt.updated_by IS '최종 수정자 로그인 ID';
COMMENT ON COLUMN public.tb_production_batch_dt.updated_at IS '최종 수정일시';

-- 3) 포장계획 ↔ 배치 M:N 연결(한 포장계획이 배치 여러 건에, 배치 한 건이 포장계획 여러 건에 연결 가능)
CREATE TABLE public.tb_production_package_batch_link_dt (
    production_package_id     BIGINT NOT NULL,
    production_batch_id       BIGINT NOT NULL,
    tenant_id                  BIGINT NOT NULL,
    created_by                 VARCHAR(100),
    created_at                 TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT pk_production_package_batch_link_dt PRIMARY KEY (production_package_id, production_batch_id),
    CONSTRAINT fk_production_package_batch_link_dt_tenant FOREIGN KEY (tenant_id)
        REFERENCES public.tb_tenant (tenant_id),
    CONSTRAINT fk_production_package_batch_link_dt_package FOREIGN KEY (production_package_id)
        REFERENCES public.tb_production_package_dt (production_package_id),
    CONSTRAINT fk_production_package_batch_link_dt_batch FOREIGN KEY (production_batch_id)
        REFERENCES public.tb_production_batch_dt (production_batch_id)
);

CREATE INDEX ix_production_package_batch_link_dt_batch
    ON public.tb_production_package_batch_link_dt (production_batch_id);

COMMENT ON TABLE public.tb_production_package_batch_link_dt IS '포장계획↔배치 M:N 연결. 생성·삭제만 하고 수정하지 않는다';
COMMENT ON COLUMN public.tb_production_package_batch_link_dt.production_package_id IS '포장계획 ID';
COMMENT ON COLUMN public.tb_production_package_batch_link_dt.production_batch_id IS '배치 ID';
COMMENT ON COLUMN public.tb_production_package_batch_link_dt.created_by IS '연결 생성자 로그인 ID';
COMMENT ON COLUMN public.tb_production_package_batch_link_dt.created_at IS '연결 생성일시';

-- 4) 원자재 계량계획(배치 기준). 작업표준서 formula_dt(배합비) 스냅샷.
CREATE TABLE public.tb_production_batch_material_dt (
    production_batch_material_id BIGSERIAL NOT NULL,
    tenant_id                     BIGINT NOT NULL,
    production_batch_id           BIGINT NOT NULL,
    material_id                    BIGINT NOT NULL,
    bom_type                       VARCHAR(20) NOT NULL DEFAULT '',
    content_percent                NUMERIC(10, 4) NOT NULL DEFAULT 0,
    content_weight                 NUMERIC(19, 4) NOT NULL,
    planned_qty                    NUMERIC(19, 4) NOT NULL,
    unit                           VARCHAR(20) NOT NULL DEFAULT '',
    input_order                    VARCHAR(10),
    remark                         VARCHAR(500),
    created_by                     VARCHAR(100),
    created_at                     TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by                     VARCHAR(100),
    updated_at                     TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT pk_production_batch_material_dt PRIMARY KEY (production_batch_material_id),
    CONSTRAINT fk_production_batch_material_dt_tenant FOREIGN KEY (tenant_id)
        REFERENCES public.tb_tenant (tenant_id),
    CONSTRAINT fk_production_batch_material_dt_batch FOREIGN KEY (production_batch_id)
        REFERENCES public.tb_production_batch_dt (production_batch_id),
    CONSTRAINT fk_production_batch_material_dt_material FOREIGN KEY (material_id, tenant_id)
        REFERENCES public.tb_material_info (material_id, tenant_id),
    CONSTRAINT ck_production_batch_material_dt_content_weight CHECK (content_weight > 0),
    CONSTRAINT ck_production_batch_material_dt_planned_qty CHECK (planned_qty >= 0)
);

CREATE INDEX ix_production_batch_material_dt_batch
    ON public.tb_production_batch_material_dt (production_batch_id);
CREATE INDEX ix_production_batch_material_dt_material
    ON public.tb_production_batch_material_dt (tenant_id, material_id);

COMMENT ON TABLE public.tb_production_batch_material_dt IS '원자재 계량계획(배치 기준). 작업표준서 formula_dt 스냅샷, planned_qty = content_weight × 배치 판수';
COMMENT ON COLUMN public.tb_production_batch_material_dt.production_batch_material_id IS '원자재 계획 ID(PK)';
COMMENT ON COLUMN public.tb_production_batch_material_dt.production_batch_id IS '배치 ID';
COMMENT ON COLUMN public.tb_production_batch_material_dt.material_id IS '원자재 ID(작업표준서 formula_dt.material_id 복사)';
COMMENT ON COLUMN public.tb_production_batch_material_dt.bom_type IS '작업표준서 bom_type 값 복사(예: PURCHASE, SEMI)';
COMMENT ON COLUMN public.tb_production_batch_material_dt.content_percent IS '작업표준서 content_percent(함량%) 값 복사, 참고용 표시';
COMMENT ON COLUMN public.tb_production_batch_material_dt.content_weight IS '작업표준서 content_weight(1판 기준 중량) 값 복사';
COMMENT ON COLUMN public.tb_production_batch_material_dt.planned_qty IS '계획소요량 = content_weight × 배치 판수(저장 시점 스냅샷)';
COMMENT ON COLUMN public.tb_production_batch_material_dt.unit IS '작업표준서 formula_dt.unit 값 복사';
COMMENT ON COLUMN public.tb_production_batch_material_dt.input_order IS '작업표준서 투입순서 값 복사(표시용)';
COMMENT ON COLUMN public.tb_production_batch_material_dt.created_by IS '등록자 로그인 ID';
COMMENT ON COLUMN public.tb_production_batch_material_dt.created_at IS '등록일시';
COMMENT ON COLUMN public.tb_production_batch_material_dt.updated_by IS '최종 수정자 로그인 ID';
COMMENT ON COLUMN public.tb_production_batch_material_dt.updated_at IS '최종 수정일시';

-- 5) 포장재 소요량(포장계획 기준). 작업표준서 sub_material_dt(EA당 수량) 스냅샷.
CREATE TABLE public.tb_production_package_material_dt (
    production_package_material_id BIGSERIAL NOT NULL,
    tenant_id                       BIGINT NOT NULL,
    production_package_id           BIGINT NOT NULL,
    material_id                      BIGINT NOT NULL,
    bom_type                         VARCHAR(20) NOT NULL DEFAULT '',
    required_qty                     NUMERIC(19, 4) NOT NULL,
    planned_qty                      NUMERIC(19, 4) NOT NULL,
    unit                             VARCHAR(20) NOT NULL DEFAULT '',
    remark                           VARCHAR(500),
    created_by                       VARCHAR(100),
    created_at                       TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by                       VARCHAR(100),
    updated_at                       TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT pk_production_package_material_dt PRIMARY KEY (production_package_material_id),
    CONSTRAINT fk_production_package_material_dt_tenant FOREIGN KEY (tenant_id)
        REFERENCES public.tb_tenant (tenant_id),
    CONSTRAINT fk_production_package_material_dt_package FOREIGN KEY (production_package_id)
        REFERENCES public.tb_production_package_dt (production_package_id),
    CONSTRAINT fk_production_package_material_dt_material FOREIGN KEY (material_id, tenant_id)
        REFERENCES public.tb_material_info (material_id, tenant_id),
    CONSTRAINT ck_production_package_material_dt_required_qty CHECK (required_qty > 0),
    CONSTRAINT ck_production_package_material_dt_planned_qty CHECK (planned_qty >= 0)
);

CREATE INDEX ix_production_package_material_dt_package
    ON public.tb_production_package_material_dt (production_package_id);
CREATE INDEX ix_production_package_material_dt_material
    ON public.tb_production_package_material_dt (tenant_id, material_id);

COMMENT ON TABLE public.tb_production_package_material_dt IS '포장재 소요량(포장계획 기준). 작업표준서 sub_material_dt 스냅샷, planned_qty = required_qty × 포장계획 EA수량';
COMMENT ON COLUMN public.tb_production_package_material_dt.production_package_material_id IS '포장재 계획 ID(PK)';
COMMENT ON COLUMN public.tb_production_package_material_dt.production_package_id IS '포장계획 ID';
COMMENT ON COLUMN public.tb_production_package_material_dt.material_id IS '포장재 ID(작업표준서 sub_material_dt.material_id 복사)';
COMMENT ON COLUMN public.tb_production_package_material_dt.bom_type IS '작업표준서 bom_type 값 복사';
COMMENT ON COLUMN public.tb_production_package_material_dt.required_qty IS '작업표준서 required_qty(EA당 수량) 값 복사';
COMMENT ON COLUMN public.tb_production_package_material_dt.planned_qty IS '계획소요량 = required_qty × 포장계획 EA수량(저장 시점 스냅샷)';
COMMENT ON COLUMN public.tb_production_package_material_dt.unit IS '작업표준서 sub_material_dt 단위(품목 unit) 복사';
COMMENT ON COLUMN public.tb_production_package_material_dt.created_by IS '등록자 로그인 ID';
COMMENT ON COLUMN public.tb_production_package_material_dt.created_at IS '등록일시';
COMMENT ON COLUMN public.tb_production_package_material_dt.updated_by IS '최종 수정자 로그인 ID';
COMMENT ON COLUMN public.tb_production_package_material_dt.updated_at IS '최종 수정일시';

COMMIT;

-- 확인(읽기 전용)
-- SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name LIKE 'tb_production_%' ORDER BY table_name;
