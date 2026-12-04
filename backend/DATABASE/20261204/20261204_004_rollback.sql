BEGIN;

DO $guard$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.tb_co_work_standard_hd
        WHERE revision > 1
        LIMIT 1
    ) THEN
        RAISE EXCEPTION
            'Work-standard revisions greater than 1 exist; refusing to restore single-revision constraints';
    END IF;
END;
$guard$;

ALTER TABLE public.tb_co_work_standard_hd
    DROP CONSTRAINT IF EXISTS uq_co_work_standard_hd_tenant_material_revision,
    DROP CONSTRAINT IF EXISTS ck_co_work_standard_hd_revision_positive,
    DROP CONSTRAINT IF EXISTS uq_co_work_standard_hd_tenant_work_standard_no;

DO $restore$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
         WHERE conrelid = 'public.tb_co_work_standard_hd'::regclass
           AND conname = 'uq_co_work_standard_hd_tenant_material'
    ) THEN
        ALTER TABLE public.tb_co_work_standard_hd
            ADD CONSTRAINT uq_co_work_standard_hd_tenant_material UNIQUE (tenant_id, material_id);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
         WHERE conrelid = 'public.tb_co_work_standard_hd'::regclass
           AND conname = 'tb_co_work_standard_hd_revision_check'
    ) THEN
        ALTER TABLE public.tb_co_work_standard_hd
            ADD CONSTRAINT tb_co_work_standard_hd_revision_check CHECK (revision = 1);
    END IF;
END;
$restore$;

ALTER TABLE public.tb_co_work_standard_hd
    DROP COLUMN IF EXISTS change_reason,
    DROP COLUMN IF EXISTS work_standard_no;

COMMENT ON COLUMN public.tb_co_work_standard_hd.revision IS NULL;
COMMENT ON COLUMN public.tb_co_work_standard_hd.material_type_code IS NULL;

COMMIT;
