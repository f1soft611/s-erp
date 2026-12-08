-- 20261207_008 재고입출마감 테이블 생성(tb_stock_closing)
-- 목적: 재고 입출고 마감일을 추가 전용 이력으로 저장한다. 현재 마감 = 테넌트의 closing_id 최댓값 행의 closing_dt(NULL이면 마감 없음).
-- 근거: docs/spec/20261207/20261207_008_재고입출마감_상세사양서.md 1절
-- 대상 테이블: tb_stock_closing (신규). 기존 테이블 구조는 바꾸지 않는다.
-- 영향 범위: 신규 테이블 1개. 서비스 반영 전에는 읽는 곳이 없어 기존 동작에 영향 없음.
-- 선행: tb_tenant
-- rollback: db/migrations/20261207_1500_create_stock_closing_rollback.sql (이력이 있으면 중단)
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF to_regclass('public.tb_stock_closing') IS NOT NULL THEN
        RAISE EXCEPTION 'tb_stock_closing 이 이미 있습니다. 기존 구조를 확인하십시오.';
    END IF;
    IF to_regclass('public.tb_tenant') IS NULL THEN
        RAISE EXCEPTION '선행 테이블 tb_tenant 이 없습니다.';
    END IF;
END
$preflight$;

CREATE TABLE public.tb_stock_closing (
    closing_id    BIGSERIAL NOT NULL,
    tenant_id     BIGINT NOT NULL,
    action_type   VARCHAR(10) NOT NULL,
    closing_type  VARCHAR(10),
    closing_value VARCHAR(10),
    closing_dt    DATE,
    remark        VARCHAR(500),
    created_by    VARCHAR(100) NOT NULL,
    created_at    TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT pk_stock_closing PRIMARY KEY (closing_id),
    CONSTRAINT ck_stock_closing_action CHECK (action_type IN ('CLOSE', 'RELEASE')),
    CONSTRAINT ck_stock_closing_type CHECK (closing_type IS NULL OR closing_type IN ('day', 'month', 'year')),
    CONSTRAINT ck_stock_closing_shape CHECK (
        (action_type = 'CLOSE' AND closing_type IS NOT NULL AND closing_value IS NOT NULL AND closing_dt IS NOT NULL)
        OR (action_type = 'RELEASE' AND closing_type IS NULL AND closing_value IS NULL AND closing_dt IS NULL)),
    CONSTRAINT fk_stock_closing_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant (tenant_id)
);

CREATE INDEX ix_stock_closing_tenant ON public.tb_stock_closing (tenant_id, closing_id DESC);

COMMENT ON TABLE public.tb_stock_closing IS '재고 입출마감 이력(추가 전용). 최신 행의 closing_dt 이하 일자는 입출고 등록·수정·취소가 제한된다';
COMMENT ON COLUMN public.tb_stock_closing.closing_id IS '마감 이력 ID(PK)';
COMMENT ON COLUMN public.tb_stock_closing.tenant_id IS '테넌트 ID';
COMMENT ON COLUMN public.tb_stock_closing.action_type IS 'CLOSE 마감 지정 / RELEASE 마감 해제';
COMMENT ON COLUMN public.tb_stock_closing.closing_type IS '지정 당시 정책(STOCK_CLOSING_TYPE) 값: day/month/year';
COMMENT ON COLUMN public.tb_stock_closing.closing_value IS '입력 값(yyyy-MM-dd / yyyy-MM / yyyy)';
COMMENT ON COLUMN public.tb_stock_closing.closing_dt IS '제한 기준일(포함). 이 일자 이하의 입출고가 제한된다';
COMMENT ON COLUMN public.tb_stock_closing.remark IS '비고';
COMMENT ON COLUMN public.tb_stock_closing.created_by IS '처리자 로그인 ID';
COMMENT ON COLUMN public.tb_stock_closing.created_at IS '처리일시';

COMMIT;

-- 확인(읽기 전용)
-- SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'tb_stock_closing' ORDER BY ordinal_position;
