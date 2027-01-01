-- 20270101_1700 Works 글 읽음 테이블 생성 (중앙 DB, 오너 적용)
-- 대상: tb_groupware_workspace_post_view_dt (신규). 기존 테이블 변경 없음.
-- 영향 범위: 적용 전에는 읽음 수 API만 실패하고 화면에는 숫자가 나오지 않는다.
-- rollback: db/migrations/20270101_1700_create_workspace_post_view_rollback.sql
-- tenant: V21__create_workspace_post_view.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

CREATE TABLE public.tb_groupware_workspace_post_view_dt (
    tenant_id BIGINT NOT NULL,
    post_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    viewed_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_gw_workspace_post_view PRIMARY KEY (tenant_id, post_id, user_id),
    CONSTRAINT fk_gw_workspace_post_view_tenant FOREIGN KEY (tenant_id) REFERENCES public.tb_tenant (tenant_id),
    CONSTRAINT fk_gw_workspace_post_view_user FOREIGN KEY (user_id) REFERENCES public.tb_user (user_id) ON DELETE CASCADE
);
COMMENT ON TABLE public.tb_groupware_workspace_post_view_dt IS 'Works 글을 읽은 사용자(글마다 1인 1행). 글 삭제는 숨김이라 행은 남는다';

COMMIT;
