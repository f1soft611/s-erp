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
