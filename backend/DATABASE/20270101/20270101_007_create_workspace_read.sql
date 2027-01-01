-- 20270101_1500 Works 방 읽음 시각 테이블 생성 (중앙 DB, 오너 적용)
-- 대상: tb_groupware_workspace_read_dt (신규). 기존 테이블 변경 없음.
-- rollback: db/migrations/20270101_1500_create_workspace_read_rollback.sql
-- tenant: V19__create_workspace_read.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

CREATE TABLE public.tb_groupware_workspace_read_dt (
    tenant_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    room_id BIGINT NOT NULL,
    read_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_gw_workspace_read PRIMARY KEY (tenant_id, user_id, room_id),
    CONSTRAINT fk_gw_workspace_read_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant (tenant_id),
    CONSTRAINT fk_gw_workspace_read_user FOREIGN KEY (user_id) REFERENCES public.tb_user (user_id) ON DELETE CASCADE
);
COMMENT ON TABLE public.tb_groupware_workspace_read_dt IS 'Works 사용자별 방을 마지막으로 연 시각';

COMMIT;
