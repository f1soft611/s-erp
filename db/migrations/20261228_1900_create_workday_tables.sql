-- 20261228_1900 업무일관리 테이블 생성 (중앙 DB, 오너 적용)
-- 목적: 업무일(tb_workdate)과 주차(tb_week)를 haccp-cloud와 같은 구조로 만든다(통합 목적이라 tb_<모듈>_ 이름 규칙의 예외).
-- 대상: tb_workdate, tb_week 신규. 영향 범위: 업무일관리 화면. 기존 데이터 변경 없음. 선행 스크립트: 없음.
-- rollback: db/migrations/20261228_1900_create_workday_tables_rollback.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

CREATE TABLE IF NOT EXISTS public.tb_workdate (
    workdate_id  BIGSERIAL PRIMARY KEY,
    tenant_id    BIGINT NOT NULL,
    work_date    DATE NOT NULL,
    work_type    VARCHAR(50) NOT NULL,
    created_by   BIGINT,
    created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by   BIGINT,
    updated_at   TIMESTAMP,
    work_source  VARCHAR(20),
    work_name    VARCHAR(100),
    work_memo    VARCHAR(100),
    CONSTRAINT uk_workdate_tenant_date UNIQUE (tenant_id, work_date),
    CONSTRAINT fk_workdate_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant (tenant_id) ON DELETE CASCADE
);
COMMENT ON TABLE public.tb_workdate IS '업무일(테넌트별 날짜 1행). work_source: API/PATTERN/MANUAL';

CREATE TABLE IF NOT EXISTS public.tb_week (
    week_id      BIGSERIAL PRIMARY KEY,
    tenant_id    BIGINT NOT NULL,
    year         INTEGER NOT NULL,
    from_date    DATE NOT NULL,
    to_date      DATE NOT NULL,
    week         INTEGER NOT NULL,
    created_by   BIGINT,
    created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by   BIGINT,
    updated_at   TIMESTAMP,
    CONSTRAINT uk_week_tenant_year_week UNIQUE (tenant_id, year, week),
    CONSTRAINT chk_week_no CHECK (week >= 1 AND week <= 53),
    CONSTRAINT chk_week_date_range CHECK (from_date <= to_date),
    CONSTRAINT fk_week_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant (tenant_id) ON DELETE CASCADE
);
COMMENT ON TABLE public.tb_week IS '업무 주차(ISO 8601, 월요일 시작)';

CREATE INDEX IF NOT EXISTS ix_week_tenant_date ON public.tb_week (tenant_id, from_date, to_date);

COMMIT;
