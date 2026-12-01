-- 20261124_001 구매자재 출고 테이블 생성 (출고의뢰 hd/dt, 출고 hd/dt)
-- 사양: docs/spec/20261124/20261124_001_purchase-outbound_상세사양서.md
-- 취소는 헤더 use_at('N')로 표현한다. 재고·LOT 컬럼은 후속 확장에서 추가한다.
-- 이 스크립트는 작성 시점에 실제 DB에 적용되지 않았다.
BEGIN;

-- 1. 출고의뢰 헤더 (MES TPR501)
CREATE TABLE public.tb_purchase_outbound_request_hd (
    purchase_outbound_request_id BIGSERIAL PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    request_no VARCHAR(30) NOT NULL,
    request_dt DATE NOT NULL,
    requester_id BIGINT NOT NULL,
    request_dept_id BIGINT,
    remark VARCHAR(500),
    use_at CHAR(1) NOT NULL DEFAULT 'Y',
    created_by VARCHAR(100),
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by VARCHAR(100),
    updated_at TIMESTAMP WITHOUT TIME ZONE,
    CONSTRAINT uq_purchase_outbound_request_hd_tenant_no UNIQUE (tenant_id, request_no),
    CONSTRAINT uq_purchase_outbound_request_hd_id_tenant UNIQUE (purchase_outbound_request_id, tenant_id),
    CONSTRAINT ck_purchase_outbound_request_hd_use_at CHECK (use_at IN ('Y', 'N')),
    CONSTRAINT fk_purchase_outbound_request_hd_tenant FOREIGN KEY (tenant_id)
        REFERENCES public.tb_tenant (tenant_id),
    CONSTRAINT fk_purchase_outbound_request_hd_requester FOREIGN KEY (requester_id)
        REFERENCES public.tb_user (user_id),
    CONSTRAINT fk_purchase_outbound_request_hd_dept FOREIGN KEY (request_dept_id)
        REFERENCES public.tb_department (department_id)
);

CREATE INDEX idx_purchase_outbound_request_hd_dt
    ON public.tb_purchase_outbound_request_hd (tenant_id, request_dt);

-- 2. 출고의뢰 상세 (MES TPR502)
CREATE TABLE public.tb_purchase_outbound_request_dt (
    purchase_outbound_request_detail_id BIGSERIAL PRIMARY KEY,
    purchase_outbound_request_id BIGINT NOT NULL,
    tenant_id BIGINT NOT NULL,
    line_no INTEGER NOT NULL,
    material_id BIGINT NOT NULL,
    request_qty NUMERIC NOT NULL,
    out_request_dt DATE NOT NULL,
    warehouse_id BIGINT,
    use_type VARCHAR(50) NOT NULL,
    request_remark VARCHAR(500),
    close_at CHAR(1) NOT NULL DEFAULT 'N',
    created_by VARCHAR(100),
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by VARCHAR(100),
    updated_at TIMESTAMP WITHOUT TIME ZONE,
    CONSTRAINT uq_purchase_outbound_request_dt_line UNIQUE (purchase_outbound_request_id, line_no),
    CONSTRAINT uq_purchase_outbound_request_dt_id_tenant UNIQUE (purchase_outbound_request_detail_id, tenant_id),
    CONSTRAINT ck_purchase_outbound_request_dt_line_no CHECK (line_no > 0),
    CONSTRAINT ck_purchase_outbound_request_dt_request_qty CHECK (request_qty > 0),
    CONSTRAINT ck_purchase_outbound_request_dt_close_at CHECK (close_at IN ('Y', 'N')),
    CONSTRAINT fk_purchase_outbound_request_dt_hd FOREIGN KEY (purchase_outbound_request_id, tenant_id)
        REFERENCES public.tb_purchase_outbound_request_hd (purchase_outbound_request_id, tenant_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_purchase_outbound_request_dt_material FOREIGN KEY (material_id, tenant_id)
        REFERENCES public.tb_material_info (material_id, tenant_id),
    CONSTRAINT fk_purchase_outbound_request_dt_warehouse FOREIGN KEY (warehouse_id)
        REFERENCES public.tb_warehouse (warehouse_id)
);

CREATE INDEX idx_purchase_outbound_request_dt_out_dt
    ON public.tb_purchase_outbound_request_dt (tenant_id, out_request_dt);
CREATE INDEX idx_purchase_outbound_request_dt_material
    ON public.tb_purchase_outbound_request_dt (tenant_id, material_id);

-- 3. 출고 헤더 (MES TMA502). 의뢰번호는 두지 않고 상세가 의뢰 상세를 참조한다.
CREATE TABLE public.tb_purchase_outbound_hd (
    purchase_outbound_id BIGSERIAL PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    outbound_no VARCHAR(30) NOT NULL,
    outbound_dt DATE NOT NULL,
    outbounder_id BIGINT NOT NULL,
    remark VARCHAR(500),
    use_at CHAR(1) NOT NULL DEFAULT 'Y',
    created_by VARCHAR(100),
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by VARCHAR(100),
    updated_at TIMESTAMP WITHOUT TIME ZONE,
    CONSTRAINT uq_purchase_outbound_hd_tenant_no UNIQUE (tenant_id, outbound_no),
    CONSTRAINT uq_purchase_outbound_hd_id_tenant UNIQUE (purchase_outbound_id, tenant_id),
    CONSTRAINT ck_purchase_outbound_hd_use_at CHECK (use_at IN ('Y', 'N')),
    CONSTRAINT fk_purchase_outbound_hd_tenant FOREIGN KEY (tenant_id)
        REFERENCES public.tb_tenant (tenant_id),
    CONSTRAINT fk_purchase_outbound_hd_outbounder FOREIGN KEY (outbounder_id)
        REFERENCES public.tb_user (user_id)
);

CREATE INDEX idx_purchase_outbound_hd_dt
    ON public.tb_purchase_outbound_hd (tenant_id, outbound_dt);

-- 4. 출고 상세 (MES TMA503). 품목·의뢰량은 의뢰 상세를 조인해서 읽는다.
CREATE TABLE public.tb_purchase_outbound_dt (
    purchase_outbound_detail_id BIGSERIAL PRIMARY KEY,
    purchase_outbound_id BIGINT NOT NULL,
    tenant_id BIGINT NOT NULL,
    line_no INTEGER NOT NULL,
    purchase_outbound_request_detail_id BIGINT NOT NULL,
    outbound_qty NUMERIC NOT NULL,
    warehouse_id BIGINT,
    remark VARCHAR(500),
    created_by VARCHAR(100),
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by VARCHAR(100),
    updated_at TIMESTAMP WITHOUT TIME ZONE,
    CONSTRAINT uq_purchase_outbound_dt_line UNIQUE (purchase_outbound_id, line_no),
    CONSTRAINT uq_purchase_outbound_dt_request_detail UNIQUE (purchase_outbound_id, purchase_outbound_request_detail_id),
    CONSTRAINT ck_purchase_outbound_dt_line_no CHECK (line_no > 0),
    CONSTRAINT ck_purchase_outbound_dt_outbound_qty CHECK (outbound_qty > 0),
    CONSTRAINT fk_purchase_outbound_dt_hd FOREIGN KEY (purchase_outbound_id, tenant_id)
        REFERENCES public.tb_purchase_outbound_hd (purchase_outbound_id, tenant_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_purchase_outbound_dt_request_detail
        FOREIGN KEY (purchase_outbound_request_detail_id, tenant_id)
        REFERENCES public.tb_purchase_outbound_request_dt (purchase_outbound_request_detail_id, tenant_id),
    CONSTRAINT fk_purchase_outbound_dt_warehouse FOREIGN KEY (warehouse_id)
        REFERENCES public.tb_warehouse (warehouse_id)
);

CREATE INDEX idx_purchase_outbound_dt_request_detail
    ON public.tb_purchase_outbound_dt (tenant_id, purchase_outbound_request_detail_id);

COMMIT;
