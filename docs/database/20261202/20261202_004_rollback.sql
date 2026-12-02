BEGIN;

DO $guard$
BEGIN
    IF EXISTS (SELECT 1 FROM public.tb_common_share_link
        WHERE link_scope = 'INTERNAL' OR length(share_token) = 22) THEN
        RAISE EXCEPTION 'New links exist; archive and approve their removal before rollback.';
    END IF;
END
$guard$;

DROP INDEX public.uq_common_share_link_active;
ALTER TABLE public.tb_common_share_link
    DROP CONSTRAINT ck_common_share_link_scope_fields,
    DROP COLUMN link_scope,
    ALTER COLUMN code_hash SET NOT NULL,
    ALTER COLUMN code_salt SET NOT NULL,
    ALTER COLUMN doc_title SET NOT NULL,
    ALTER COLUMN payload SET NOT NULL,
    ALTER COLUMN expires_at SET NOT NULL;
CREATE UNIQUE INDEX uq_common_share_link_active
    ON public.tb_common_share_link (tenant_id, doc_type, doc_ref_id)
    WHERE canceled_yn = 'N';
COMMIT;
