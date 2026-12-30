-- 20261230_1800 Works 업무 표 사용자별 차트 설정 테이블 (중앙 DB, 오너 적용)
-- 대상: tb_groupware_works_chart_dt (신규)
-- 영향 범위: 업무 표 차트 영역. 적용 전에는 차트 영역만 오류를 보이고 표는 동작한다.
-- rollback: db/migrations/20261230_1800_create_works_chart_table_rollback.sql
-- tenant: V7__create_works_chart_table.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

CREATE TABLE public.tb_groupware_works_chart_dt (
    tenant_id BIGINT NOT NULL,
    app_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    charts_json JSONB NOT NULL,
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_gw_works_chart PRIMARY KEY (tenant_id, app_id, user_id),
    CONSTRAINT ck_gw_works_chart_json CHECK (jsonb_typeof(charts_json) = 'array'),
    CONSTRAINT fk_gw_works_chart_app FOREIGN KEY (tenant_id, app_id)
        REFERENCES public.tb_groupware_works_app_hd (tenant_id, app_id) ON DELETE CASCADE
);
COMMENT ON TABLE public.tb_groupware_works_chart_dt IS 'Works 업무 표의 사용자별 차트 설정(행이 없으면 기본 차트)';

COMMIT;
