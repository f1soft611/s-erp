BEGIN;

CREATE UNIQUE INDEX uq_work_standard_tb_user_user_id_tenant_id_unique
    ON public.tb_user (user_id, tenant_id);
CREATE UNIQUE INDEX uq_work_standard_tb_process_group_process_map_id_tenant_id_unique
    ON public.tb_process_group_process (map_id, tenant_id);

CREATE TABLE public.tb_co_work_standard_hd (
    work_standard_id BIGSERIAL PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    material_id BIGINT NOT NULL,
    revision SMALLINT NOT NULL DEFAULT 1 CHECK (revision = 1),
    item_kind VARCHAR(10) NOT NULL CHECK (item_kind IN ('group', 'child', 'single')),
    group_material_id BIGINT,
    group_revision SMALLINT,
    material_type_code VARCHAR(100),
    change_type_code VARCHAR(100) NOT NULL,
    management_no TEXT NOT NULL,
    apply_start_dt DATE NOT NULL,
    apply_end_dt DATE,
    established_dt DATE,
    revised_dt DATE,
    production_manager_id BIGINT,
    researcher_id BIGINT,
    sales_manager_id BIGINT,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT NOT NULL,
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by BIGINT NOT NULL,
    CONSTRAINT uq_co_work_standard_hd_tenant_material UNIQUE (tenant_id, material_id),
    CONSTRAINT uq_co_work_standard_hd_id_tenant UNIQUE (work_standard_id, tenant_id),
    CONSTRAINT fk_co_work_standard_hd_tenant FOREIGN KEY (tenant_id)
        REFERENCES public.tb_tenant (tenant_id),
    CONSTRAINT fk_co_work_standard_hd_material FOREIGN KEY (material_id, tenant_id)
        REFERENCES public.tb_material_info (material_id, tenant_id),
    CONSTRAINT fk_co_work_standard_hd_group_material FOREIGN KEY (group_material_id, tenant_id)
        REFERENCES public.tb_material_info (material_id, tenant_id),
    CONSTRAINT fk_co_work_standard_hd_production_manager FOREIGN KEY (production_manager_id, tenant_id)
        REFERENCES public.tb_user (user_id, tenant_id),
    CONSTRAINT fk_co_work_standard_hd_researcher FOREIGN KEY (researcher_id, tenant_id)
        REFERENCES public.tb_user (user_id, tenant_id),
    CONSTRAINT fk_co_work_standard_hd_sales_manager FOREIGN KEY (sales_manager_id, tenant_id)
        REFERENCES public.tb_user (user_id, tenant_id)
);

CREATE TABLE public.tb_co_work_standard_process_dt (
    process_detail_id BIGSERIAL PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    work_standard_id BIGINT NOT NULL,
    sort_seq INTEGER NOT NULL,
    process_map_id BIGINT NOT NULL,
    input_materials TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL,
    important BOOLEAN NOT NULL DEFAULT FALSE,
    place TEXT NOT NULL DEFAULT '',
    equipment TEXT NOT NULL DEFAULT '',
    container TEXT NOT NULL DEFAULT '',
    method TEXT NOT NULL DEFAULT '',
    temp_from NUMERIC NOT NULL DEFAULT 0,
    temp_to NUMERIC NOT NULL DEFAULT 0,
    temp_tol NUMERIC NOT NULL DEFAULT 0,
    duration_from NUMERIC NOT NULL DEFAULT 0,
    duration_to NUMERIC NOT NULL DEFAULT 0,
    duration_tol NUMERIC NOT NULL DEFAULT 0,
    rpm_from NUMERIC NOT NULL DEFAULT 0,
    rpm_to NUMERIC NOT NULL DEFAULT 0,
    rpm_tol NUMERIC NOT NULL DEFAULT 0,
    filter_tool TEXT NOT NULL DEFAULT '',
    filter_value NUMERIC NOT NULL DEFAULT 0,
    filter_unit TEXT NOT NULL DEFAULT '',
    item_name TEXT NOT NULL DEFAULT '',
    box TEXT NOT NULL DEFAULT '',
    qty NUMERIC NOT NULL DEFAULT 0,
    area NUMERIC NOT NULL DEFAULT 0,
    work_minutes NUMERIC NOT NULL DEFAULT 0,
    remark TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT NOT NULL,
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by BIGINT NOT NULL,
    CONSTRAINT uq_co_work_standard_process_sort UNIQUE (tenant_id, work_standard_id, sort_seq),
    CONSTRAINT fk_co_work_standard_process_tenant FOREIGN KEY (tenant_id)
        REFERENCES public.tb_tenant (tenant_id),
    CONSTRAINT fk_co_work_standard_process_header FOREIGN KEY (work_standard_id, tenant_id)
        REFERENCES public.tb_co_work_standard_hd (work_standard_id, tenant_id),
    CONSTRAINT fk_co_work_standard_process_map FOREIGN KEY (process_map_id, tenant_id)
        REFERENCES public.tb_process_group_process (map_id, tenant_id)
);

CREATE TABLE public.tb_co_work_standard_formula_dt (
    formula_detail_id BIGSERIAL PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    work_standard_id BIGINT NOT NULL,
    sort_seq INTEGER NOT NULL,
    material_id BIGINT NOT NULL,
    process_name TEXT NOT NULL DEFAULT '',
    unit TEXT NOT NULL,
    input_qty NUMERIC NOT NULL CHECK (input_qty > 0),
    ratio NUMERIC NOT NULL DEFAULT 0,
    lot_input BOOLEAN NOT NULL DEFAULT FALSE,
    substitute TEXT NOT NULL DEFAULT '',
    remark TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT NOT NULL,
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by BIGINT NOT NULL,
    CONSTRAINT uq_co_work_standard_formula_sort UNIQUE (tenant_id, work_standard_id, sort_seq),
    CONSTRAINT fk_co_work_standard_formula_tenant FOREIGN KEY (tenant_id)
        REFERENCES public.tb_tenant (tenant_id),
    CONSTRAINT fk_co_work_standard_formula_header FOREIGN KEY (work_standard_id, tenant_id)
        REFERENCES public.tb_co_work_standard_hd (work_standard_id, tenant_id),
    CONSTRAINT fk_co_work_standard_formula_material FOREIGN KEY (material_id, tenant_id)
        REFERENCES public.tb_material_info (material_id, tenant_id)
);

CREATE TABLE public.tb_co_work_standard_sub_material_dt (
    sub_material_detail_id BIGSERIAL PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    work_standard_id BIGINT NOT NULL,
    sort_seq INTEGER NOT NULL,
    material_id BIGINT NOT NULL,
    required_qty NUMERIC NOT NULL CHECK (required_qty > 0),
    consume_process TEXT NOT NULL DEFAULT '',
    bom_type TEXT NOT NULL DEFAULT '',
    valid_from DATE,
    valid_to DATE,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT NOT NULL,
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by BIGINT NOT NULL,
    CONSTRAINT uq_co_work_standard_sub_material_sort UNIQUE (tenant_id, work_standard_id, sort_seq),
    CONSTRAINT fk_co_work_standard_sub_material_tenant FOREIGN KEY (tenant_id)
        REFERENCES public.tb_tenant (tenant_id),
    CONSTRAINT fk_co_work_standard_sub_material_header FOREIGN KEY (work_standard_id, tenant_id)
        REFERENCES public.tb_co_work_standard_hd (work_standard_id, tenant_id),
    CONSTRAINT fk_co_work_standard_sub_material_material FOREIGN KEY (material_id, tenant_id)
        REFERENCES public.tb_material_info (material_id, tenant_id)
);

CREATE TABLE public.tb_co_work_standard_set_product_dt (
    set_product_detail_id BIGSERIAL PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    work_standard_id BIGINT NOT NULL,
    sort_seq INTEGER NOT NULL,
    material_id BIGINT NOT NULL,
    qty NUMERIC NOT NULL CHECK (qty > 0),
    remark TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by BIGINT NOT NULL,
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by BIGINT NOT NULL,
    CONSTRAINT uq_co_work_standard_set_product_sort UNIQUE (tenant_id, work_standard_id, sort_seq),
    CONSTRAINT fk_co_work_standard_set_product_tenant FOREIGN KEY (tenant_id)
        REFERENCES public.tb_tenant (tenant_id),
    CONSTRAINT fk_co_work_standard_set_product_header FOREIGN KEY (work_standard_id, tenant_id)
        REFERENCES public.tb_co_work_standard_hd (work_standard_id, tenant_id),
    CONSTRAINT fk_co_work_standard_set_product_material FOREIGN KEY (material_id, tenant_id)
        REFERENCES public.tb_material_info (material_id, tenant_id)
);

CREATE INDEX ix_co_work_standard_process_document ON public.tb_co_work_standard_process_dt (tenant_id, work_standard_id);
CREATE INDEX ix_co_work_standard_formula_document ON public.tb_co_work_standard_formula_dt (tenant_id, work_standard_id);
CREATE INDEX ix_co_work_standard_sub_material_document ON public.tb_co_work_standard_sub_material_dt (tenant_id, work_standard_id);
CREATE INDEX ix_co_work_standard_set_product_document ON public.tb_co_work_standard_set_product_dt (tenant_id, work_standard_id);

COMMIT;
