-- [롤백] 20261208_004 품목구분·판당수량. 저장된 값 소실(material_division_code, plate_qty).
BEGIN;

DELETE FROM public.tb_common_code_item
WHERE item_code IN ('GROUP', 'SPEC', 'SET', 'ETC')
  AND group_id IN (SELECT common_code_group_id FROM public.tb_common_code_group WHERE group_code = 'MATERIAL_DIVISION');

DELETE FROM public.tb_common_code_group WHERE group_code = 'MATERIAL_DIVISION';

ALTER TABLE public.tb_material_info
    DROP COLUMN IF EXISTS material_division_code,
    DROP COLUMN IF EXISTS plate_qty;

COMMIT;
