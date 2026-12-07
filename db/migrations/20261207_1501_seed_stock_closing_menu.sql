-- 20261207_004 재고입출마감 메뉴·권한 seed
-- 1) 재고관리 그룹(MATERIALS_STOCK) 아래 MATERIALS_STOCK_CLOSING(재고입출마감, /materials/stock/closing, 정렬 40)을 추가한다.
-- 2) 권한은 기초재고등록(MATERIALS_STOCK_OPENING_CREATE)의 역할별 권한 행을 그대로 복제한다(조회·생성·수정·삭제).
-- 근거: docs/spec/20261207/20261207_004_재고입출마감_상세사양서.md 5절. 스키마 변경 없음.
-- 재실행해도 안전하다(이미 있는 행은 건너뜀). 화면 코드 반영 후 실행한다.
-- rollback: db/migrations/20261207_1501_seed_stock_closing_menu_rollback.sql
BEGIN;

INSERT INTO public.tb_menu (
    tenant_id, module_id, parent_menu_id, menu_code, menu_nm,
    menu_url, icon_nm, sort_order, use_at, menu_dc
)
SELECT g.tenant_id, g.module_id, g.menu_id, 'MATERIALS_STOCK_CLOSING', '재고입출마감',
       '/materials/stock/closing', s.icon_nm, 40, s.use_at,
       '마감 기준(일·월·년)에 따라 재고 입출고 마감일을 지정합니다. 마감일 이전은 입출고가 제한됩니다.'
  FROM public.tb_menu g
  JOIN public.tb_menu s ON s.menu_code = 'MATERIALS_STOCK_OPENING_CREATE' AND s.tenant_id = g.tenant_id
 WHERE g.menu_code = 'MATERIALS_STOCK'
ON CONFLICT (tenant_id, menu_code) DO NOTHING;

INSERT INTO public.tb_role_menu_permission (role_id, menu_id, permission_id)
SELECT rp.role_id, n.menu_id, rp.permission_id
  FROM public.tb_menu n
  JOIN public.tb_menu s ON s.tenant_id = n.tenant_id AND s.menu_code = 'MATERIALS_STOCK_OPENING_CREATE'
  JOIN public.tb_role_menu_permission rp ON rp.menu_id = s.menu_id
 WHERE n.menu_code = 'MATERIALS_STOCK_CLOSING'
ON CONFLICT DO NOTHING;

COMMIT;

-- 확인(읽기 전용)
-- SELECT tenant_id, menu_id, menu_code, menu_nm, menu_url, sort_order FROM tb_menu WHERE menu_code = 'MATERIALS_STOCK_CLOSING';
