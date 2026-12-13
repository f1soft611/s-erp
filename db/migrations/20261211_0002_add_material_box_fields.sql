-- 20261211_0002 품목 박스종류(box_type_code)·내입수량(구)(legacy_inner_qty) 컬럼 추가
-- 박스종류는 공통코드(BOX_TYPE) 선택값, 내입수량(구)는 계산식과 무관한 레거시 참고용 정수 수량이다.
-- 이 스크립트는 작성 시점에 실제 DB에 적용되지 않았다. 재실행해도 안전하다.
BEGIN;

ALTER TABLE public.tb_material_info
    ADD COLUMN IF NOT EXISTS box_type_code VARCHAR(10),
    ADD COLUMN IF NOT EXISTS legacy_inner_qty INTEGER;

COMMENT ON COLUMN public.tb_material_info.box_type_code IS '박스종류. 공통코드 BOX_TYPE';
COMMENT ON COLUMN public.tb_material_info.legacy_inner_qty IS '내입수량(구). 레거시 참고용 정수, 계산식과 무관';

COMMIT;
