-- 20270101_0900 Works 관심 방·업무 표 테이블 생성 (중앙 DB, 오너 적용)
-- 목적: Works 좌측 목록의 사용자별 관심 저장
-- 대상: tb_groupware_workspace_favorite_dt (신규)
-- 영향 범위: 신규 테이블만. 기존 테이블 변경 없음.
-- rollback: db/migrations/20270101_0900_create_workspace_favorite_rollback.sql
-- tenant: V14__create_workspace_favorite.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

CREATE TABLE public.tb_groupware_workspace_favorite_dt (
    tenant_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    target_type VARCHAR(10) NOT NULL,
    target_id BIGINT NOT NULL,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_gw_workspace_favorite PRIMARY KEY (tenant_id, user_id, target_type, target_id),
    CONSTRAINT ck_gw_workspace_favorite_type CHECK (target_type IN ('ROOM', 'APP')),
    CONSTRAINT fk_gw_workspace_favorite_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant (tenant_id),
    CONSTRAINT fk_gw_workspace_favorite_user FOREIGN KEY (user_id) REFERENCES public.tb_user (user_id) ON DELETE CASCADE
);
COMMENT ON TABLE public.tb_groupware_workspace_favorite_dt IS 'Works 사용자별 관심 협업방(ROOM)·업무 표(APP)';

COMMIT;
