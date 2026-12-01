-- 20261201_005 롤백: PKG중량·PKG수량 컬럼 제거, 단위중량을 정수(bigint)로 되돌림
-- 주의: PKG중량·PKG수량 값은 사라지고, 소수 단위중량은 정수로 반올림된다(범위를 넘는 값은 실패하므로 먼저 확인한다).
BEGIN;

ALTER TABLE public.tb_material_info DROP CONSTRAINT IF EXISTS ck_tb_material_info_weights_nonneg;
ALTER TABLE public.tb_material_info DROP COLUMN IF EXISTS pkg_weight;
ALTER TABLE public.tb_material_info DROP COLUMN IF EXISTS pkg_qty;
ALTER TABLE public.tb_material_info
    ALTER COLUMN material_weight TYPE BIGINT USING ROUND(material_weight)::BIGINT;
COMMENT ON COLUMN public.tb_material_info.material_weight IS NULL;

COMMIT;
