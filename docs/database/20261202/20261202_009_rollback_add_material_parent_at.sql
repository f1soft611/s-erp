-- 20261202_009 롤백: 품목 상위 품목 여부(parent_at) 컬럼 제거. 상위·하위 관계(parent_material_id)는 그대로 남는다.
BEGIN;

ALTER TABLE public.tb_material_info DROP CONSTRAINT IF EXISTS ck_tb_material_info_parent_at;
ALTER TABLE public.tb_material_info DROP COLUMN IF EXISTS parent_at;

COMMIT;
