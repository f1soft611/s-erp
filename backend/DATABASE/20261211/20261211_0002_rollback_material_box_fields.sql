-- 20261211_0002 롤백: 품목 박스종류·내입수량(구) 컬럼 제거
BEGIN;

ALTER TABLE public.tb_material_info
    DROP COLUMN IF EXISTS box_type_code,
    DROP COLUMN IF EXISTS legacy_inner_qty;

COMMIT;
