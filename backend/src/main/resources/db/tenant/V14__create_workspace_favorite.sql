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
