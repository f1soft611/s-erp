-- 20261201_003 롤백: 품목 상위 품목·사용 여부 컬럼 제거 (입력된 상위·하위 관계와 사용 여부는 사라진다)
-- 하위 품목 행은 삭제하지 않고 독립 품목으로 남는다. 롤백 전에 필요하면 parent_material_id 값을 백업한다.
BEGIN;

DROP INDEX IF EXISTS public.ix_tb_material_info_tenant_parent;
ALTER TABLE public.tb_material_info DROP CONSTRAINT IF EXISTS fk_tb_material_info_parent;
ALTER TABLE public.tb_material_info DROP CONSTRAINT IF EXISTS ck_tb_material_info_parent_not_self;
ALTER TABLE public.tb_material_info DROP CONSTRAINT IF EXISTS ck_tb_material_info_use_at;
ALTER TABLE public.tb_material_info DROP COLUMN IF EXISTS parent_material_id;
ALTER TABLE public.tb_material_info DROP COLUMN IF EXISTS use_at;

COMMIT;
