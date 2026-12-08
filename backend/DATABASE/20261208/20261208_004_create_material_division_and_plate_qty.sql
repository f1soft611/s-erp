-- [적용 전] 2026-12-08 품목구분(material_division_code)·판당수량(plate_qty) 추가
-- 목적: 품목관리에 '품목구분'(품군/품규/셋트/기타) 분류와 '판당수량'(제품 1판 구성 수량, 생산용)을 추가한다.
-- 대상 테이블: tb_material_info (컬럼 2개 추가). 공통코드 그룹 MATERIAL_DIVISION 신설(항목 GROUP/SPEC/SET/ETC).
-- 영향 범위: 기존 행은 두 컬럼 모두 NULL로 남는다(기존 동작 변화 없음). 품목계정이 반제품·제품인 행은
--   애플리케이션(MaterialInfoServiceImpl)에서 품목구분 입력을 요구하므로, 코드 배포 후 해당 품목은 수정 시 값을 채워야 한다.
-- 선행: 20261023_004(공통코드 그룹 기본 시드), 20261022_010(tb_material_info)
BEGIN;

ALTER TABLE public.tb_material_info
    ADD COLUMN material_division_code VARCHAR(10),
    ADD COLUMN plate_qty NUMERIC;

COMMENT ON COLUMN public.tb_material_info.material_division_code
    IS '품목구분(공통코드 MATERIAL_DIVISION: GROUP=품군/SPEC=품규/SET=셋트/ETC=기타). 품목계정=SEMI이면 GROUP·ETC만, PRODUCT이면 SPEC·SET·ETC만 허용';
COMMENT ON COLUMN public.tb_material_info.plate_qty
    IS '판당수량(제품 1판에 구성되는 수량). 소수 2자리, 생산 공정 참고용';

INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at)
SELECT tenant_id, 'MATERIAL_DIVISION', '품목구분', NULL, 45, 'Y'
FROM public.tb_tenant
WHERE use_at = 'Y'
ON CONFLICT (tenant_id, group_code) DO NOTHING;

INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at)
SELECT g.tenant_id, g.common_code_group_id, seed.item_code, seed.item_nm, seed.item_dc, seed.sort_order, 'Y'
FROM public.tb_common_code_group g
CROSS JOIN (VALUES
    ('GROUP', '품군', '반제품 전용', 10),
    ('SPEC', '품규', '제품 전용', 20),
    ('SET', '셋트', '제품 전용', 30),
    ('ETC', '기타', NULL::varchar, 40)
) AS seed(item_code, item_nm, item_dc, sort_order)
WHERE g.group_code = 'MATERIAL_DIVISION'
ON CONFLICT (group_id, item_code) DO NOTHING;

COMMIT;
