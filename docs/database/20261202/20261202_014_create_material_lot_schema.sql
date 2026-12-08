-- 20261202_002 품목 LOT 마스터 생성 (TLT101 대응)
-- 근거: docs/spec/20261202/20261202_014_품목LOT채번_상세사양서.md
-- 사용자 제시 DDL(2026-12-02). lot_no 주석만 확정된 채번 규칙으로 갱신했다.
-- 읽기 전용 MCP 확인(2026-12-02, s-erp_central_dev): tb_material_lot 없음, tb_material_info UNIQUE (material_id, tenant_id) 존재.
-- 선행 조건: public.tb_tenant 및 public.tb_material_info 존재. 대상 DB를 확인한 뒤 한 번만 실행한다.
-- 신규/수정 실행 주체와 날짜는 업무 Service(MaterialLotService)에서 전달한다. 사용자 작성 트리거는 없다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF to_regclass('public.tb_material_lot') IS NOT NULL THEN
        RAISE EXCEPTION 'tb_material_lot가 이미 있습니다. 기존 구조를 확인하십시오.';
    END IF;
    IF to_regclass('public.tb_material_info') IS NULL OR to_regclass('public.tb_tenant') IS NULL THEN
        RAISE EXCEPTION '선행 테넌트/품목 마스터가 없습니다.';
    END IF;
END
$preflight$;

CREATE TABLE public.tb_material_lot (
    lot_id          BIGSERIAL NOT NULL,
    tenant_id       BIGINT NOT NULL,
    material_id     BIGINT NOT NULL,
    lot_no          VARCHAR(50) NOT NULL,
    manufacture_dt  DATE,
    expire_dt       DATE,
    receipt_dt      DATE,
    use_at          CHAR(1) NOT NULL DEFAULT 'Y',
    remark          VARCHAR(500),
    created_by      VARCHAR(100),
    created_at      TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by      VARCHAR(100),
    updated_at      TIMESTAMP WITHOUT TIME ZONE,

    CONSTRAINT pk_tb_material_lot PRIMARY KEY (lot_id),
    CONSTRAINT uq_material_lot_tenant_id UNIQUE (tenant_id, lot_id),
    CONSTRAINT uq_material_lot_tenant_no UNIQUE (tenant_id, lot_no),
    CONSTRAINT fk_material_lot_tenant FOREIGN KEY (tenant_id)
        REFERENCES public.tb_tenant (tenant_id),
    CONSTRAINT fk_material_lot_material FOREIGN KEY (material_id, tenant_id)
        REFERENCES public.tb_material_info (material_id, tenant_id),
    CONSTRAINT ck_material_lot_no CHECK (lot_no <> '' AND lot_no = btrim(lot_no)),
    CONSTRAINT ck_material_lot_use CHECK (use_at IN ('Y', 'N')),
    CONSTRAINT ck_material_lot_expire CHECK (
        manufacture_dt IS NULL OR expire_dt IS NULL OR expire_dt >= manufacture_dt
    )
);

CREATE INDEX ix_material_lot_tenant_material
    ON public.tb_material_lot (tenant_id, material_id);
CREATE INDEX ix_material_lot_tenant_expire
    ON public.tb_material_lot (tenant_id, expire_dt)
    WHERE use_at = 'Y' AND expire_dt IS NOT NULL;

COMMENT ON TABLE public.tb_material_lot IS '품목별 LOT 마스터(제조일·유효기간·최초 입고일 관리)';
COMMENT ON COLUMN public.tb_material_lot.lot_id IS 'LOT 내부 식별자(PK, 자동 부여)';
COMMENT ON COLUMN public.tb_material_lot.tenant_id IS '테넌트 ID. LOT 참조는 tenant_id와 lot_id를 함께 사용';
COMMENT ON COLUMN public.tb_material_lot.material_id IS '품목 내부 ID. tenant_id와 함께 품목 마스터 참조';
COMMENT ON COLUMN public.tb_material_lot.lot_no IS '테넌트 내 고유 LOT번호. 관리품목(lot_management_at=Y)은 품목계정 약어+입고년4+월1(1~9,A~C)+일1(1~9,A~V)+36진수 순번4(0001~ZZZZ, 약어+입고일 단위), 미관리 품목은 X+품목코드(품목당 1회 생성)';
COMMENT ON COLUMN public.tb_material_lot.manufacture_dt IS 'LOT 제조일. LOT 미사용 고정번호는 여러 제조분이 섞일 수 있으므로 NULL로 두고 업무 행의 실제 날짜를 사용';
COMMENT ON COLUMN public.tb_material_lot.expire_dt IS 'LOT 유효기간 종료일(소비기한). 제조일이 있으면 제조일 이상. 미사용 고정번호의 실제 기한은 업무 행에서 관리';
COMMENT ON COLUMN public.tb_material_lot.receipt_dt IS '최초 유효 입고일. 채번/예약만 한 LOT는 NULL. 개별 입고일은 입고 원본에 보존';
COMMENT ON COLUMN public.tb_material_lot.use_at IS '사용 여부(Y/N). 미사용은 삭제가 아니며 과거 LOT 참조와 이력을 보존';
COMMENT ON COLUMN public.tb_material_lot.remark IS 'LOT 비고';
COMMENT ON COLUMN public.tb_material_lot.created_by IS '등록자 로그인 ID. 입고 업무 테이블과 같은 varchar(100) 사용';
COMMENT ON COLUMN public.tb_material_lot.created_at IS '등록일시. LOT 채번/예약 시점이며 최초 입고일과 구분';
COMMENT ON COLUMN public.tb_material_lot.updated_by IS '최종 수정자 로그인 ID';
COMMENT ON COLUMN public.tb_material_lot.updated_at IS '최종 수정일시. 업무 Service/SP가 수정 시 설정';

COMMIT;
