-- 20261201_003 품목 상위 품목(parent_material_id)·사용 여부(use_at) 컬럼 추가
-- 상위·하위 품목 트리(상위 품목 아래 하위 품목은 2단계까지)와 단종·미사용 처리를 위한 컬럼이다.
-- 기존 품목은 모두 상위 없는 독립 품목(parent_material_id NULL), 사용(use_at 'Y')으로 남는다.
-- 상위·하위 규칙(허용 계정, 2단계, 상위 변경 불가, 미사용 제한)은 서버가 검증한다. 여기서는 참조 무결성과 기본 CHECK만 둔다.
-- 이 스크립트는 작성 시점에 실제 DB에 적용되지 않았다. 재실행해도 안전하다.
BEGIN;

ALTER TABLE public.tb_material_info
    ADD COLUMN IF NOT EXISTS parent_material_id BIGINT,
    ADD COLUMN IF NOT EXISTS use_at VARCHAR(1) NOT NULL DEFAULT 'Y';

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_tb_material_info_parent'
                   AND conrelid = 'public.tb_material_info'::regclass) THEN
        ALTER TABLE public.tb_material_info
            ADD CONSTRAINT fk_tb_material_info_parent
            FOREIGN KEY (parent_material_id, tenant_id)
            REFERENCES public.tb_material_info (material_id, tenant_id);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_tb_material_info_parent_not_self'
                   AND conrelid = 'public.tb_material_info'::regclass) THEN
        ALTER TABLE public.tb_material_info
            ADD CONSTRAINT ck_tb_material_info_parent_not_self
            CHECK (parent_material_id IS NULL OR parent_material_id <> material_id);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_tb_material_info_use_at'
                   AND conrelid = 'public.tb_material_info'::regclass) THEN
        ALTER TABLE public.tb_material_info
            ADD CONSTRAINT ck_tb_material_info_use_at CHECK (use_at IN ('Y', 'N'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS ix_tb_material_info_tenant_parent
    ON public.tb_material_info (tenant_id, parent_material_id)
    WHERE parent_material_id IS NOT NULL;

COMMENT ON COLUMN public.tb_material_info.parent_material_id IS '상위 품목 ID(같은 테넌트의 tb_material_info.material_id). NULL이면 독립 품목 또는 상위 품목. 2단계까지, 등록 후 변경하지 않는다';
COMMENT ON COLUMN public.tb_material_info.use_at IS '사용 여부 Y/N. N이면 단종·미사용 품목. 사용 중인 하위 품목이 있는 상위 품목은 N으로 바꿀 수 없다';

COMMIT;
