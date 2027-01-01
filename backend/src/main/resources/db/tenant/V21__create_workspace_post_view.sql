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
