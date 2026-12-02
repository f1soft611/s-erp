BEGIN;

ALTER TABLE public.tb_common_share_link
    ADD COLUMN link_scope VARCHAR(8) NOT NULL DEFAULT 'EXTERNAL',
    ALTER COLUMN code_hash DROP NOT NULL,
    ALTER COLUMN code_salt DROP NOT NULL,
    ALTER COLUMN doc_title DROP NOT NULL,
    ALTER COLUMN payload DROP NOT NULL,
    ALTER COLUMN expires_at DROP NOT NULL,
    ADD CONSTRAINT ck_common_share_link_scope_fields CHECK (
        (link_scope = 'EXTERNAL' AND code_hash IS NOT NULL AND code_salt IS NOT NULL
            AND doc_title IS NOT NULL AND payload IS NOT NULL AND expires_at IS NOT NULL)
        OR
        (link_scope = 'INTERNAL' AND doc_ref_id IS NOT NULL AND doc_ref_id > 0
            AND code_hash IS NULL AND code_salt IS NULL AND doc_title IS NULL
            AND payload IS NULL AND expires_at IS NULL)
    );

DROP INDEX public.uq_common_share_link_active;
CREATE UNIQUE INDEX uq_common_share_link_active
    ON public.tb_common_share_link (tenant_id, doc_type, doc_ref_id)
    WHERE canceled_yn = 'N' AND link_scope = 'EXTERNAL';

COMMIT;
