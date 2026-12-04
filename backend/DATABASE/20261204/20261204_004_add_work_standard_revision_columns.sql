BEGIN;

-- 1) 작업표준서 번호(work_standard_no): 기존 management_no 값으로 백필 후 NOT NULL + tenant 내 유일
ALTER TABLE public.tb_co_work_standard_hd
    ADD COLUMN IF NOT EXISTS work_standard_no TEXT;

UPDATE public.tb_co_work_standard_hd
   SET work_standard_no = management_no
 WHERE work_standard_no IS NULL;

ALTER TABLE public.tb_co_work_standard_hd
    ALTER COLUMN work_standard_no SET NOT NULL;

DO $uq$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
         WHERE conrelid = 'public.tb_co_work_standard_hd'::regclass
           AND conname = 'uq_co_work_standard_hd_tenant_work_standard_no'
    ) THEN
        ALTER TABLE public.tb_co_work_standard_hd
            ADD CONSTRAINT uq_co_work_standard_hd_tenant_work_standard_no
            UNIQUE (tenant_id, work_standard_no);
    END IF;
END;
$uq$;

-- 2) 변경사유
ALTER TABLE public.tb_co_work_standard_hd
    ADD COLUMN IF NOT EXISTS change_reason TEXT NOT NULL DEFAULT '';

-- 3) 개정 허용: revision = 1 CHECK -> revision >= 1
ALTER TABLE public.tb_co_work_standard_hd
    DROP CONSTRAINT IF EXISTS tb_co_work_standard_hd_revision_check;

DO $ck$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
         WHERE conrelid = 'public.tb_co_work_standard_hd'::regclass
           AND conname = 'ck_co_work_standard_hd_revision_positive'
    ) THEN
        ALTER TABLE public.tb_co_work_standard_hd
            ADD CONSTRAINT ck_co_work_standard_hd_revision_positive
            CHECK (revision >= 1);
    END IF;
END;
$ck$;

-- 4) 품목당 1건 -> 품목+개정차수당 1건
ALTER TABLE public.tb_co_work_standard_hd
    DROP CONSTRAINT IF EXISTS uq_co_work_standard_hd_tenant_material;

DO $uqm$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
         WHERE conrelid = 'public.tb_co_work_standard_hd'::regclass
           AND conname = 'uq_co_work_standard_hd_tenant_material_revision'
    ) THEN
        ALTER TABLE public.tb_co_work_standard_hd
            ADD CONSTRAINT uq_co_work_standard_hd_tenant_material_revision
            UNIQUE (tenant_id, material_id, revision);
    END IF;
END;
$uqm$;

COMMENT ON COLUMN public.tb_co_work_standard_hd.work_standard_no IS '작업표준서 번호(tenant 내 유일). 개정마다 새로 발급한다';
COMMENT ON COLUMN public.tb_co_work_standard_hd.change_reason IS '변경사유';
COMMENT ON COLUMN public.tb_co_work_standard_hd.revision IS '개정차수(1 이상). 품목+개정차수당 1건';
COMMENT ON COLUMN public.tb_co_work_standard_hd.material_type_code IS '미사용(호환 유지용, nullable)';

COMMIT;
