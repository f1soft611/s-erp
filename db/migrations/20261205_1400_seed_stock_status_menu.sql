-- 20261205_003 재고현황 메뉴·권한 seed
-- 1) 재고관리 그룹(MATERIALS_STOCK) 아래 MATERIALS_STOCK_STATUS(재고현황, /materials/stock/onhand-status, 정렬 30)를 추가한다.
-- 2) 권한은 기초재고현황(MATERIALS_STOCK_OPENING_STATUS)의 READ·EXCEL 행을 그대로 복제한다.
-- 근거: docs/spec/20261205/20261205_003_재고현황_상세사양서.md 2절. 스키마 변경 없음.
-- 재실행해도 안전하다(이미 있는 행은 건너뜀). 화면 코드 반영 후 실행한다.
-- rollback: db/migrations/20261205_1400_seed_stock_status_menu_rollback.sql
BEGIN;

INSERT INTO public.tb_menu (
    tenant_id, module_id, parent_menu_id, menu_code, menu_nm,
    menu_url, icon_nm, sort_order, use_at, menu_dc
)
SELECT g.tenant_id, g.module_id, g.menu_id, 'MATERIALS_STOCK_STATUS', '재고현황',
       '/materials/stock/onhand-status', s.icon_nm, 30, s.use_at,
       '창고·품목·LOT별 현재고와 수불 이력을 조회합니다.'
  FROM public.tb_menu g
  JOIN public.tb_menu s ON s.menu_code = 'MATERIALS_STOCK_OPENING_STATUS' AND s.tenant_id = g.tenant_id
 WHERE g.menu_code = 'MATERIALS_STOCK'
ON CONFLICT (tenant_id, menu_code) DO NOTHING;

INSERT INTO public.tb_role_menu_permission (role_id, menu_id, permission_id)
SELECT rp.role_id, n.menu_id, rp.permission_id
  FROM public.tb_menu n
  JOIN public.tb_menu s ON s.tenant_id = n.tenant_id AND s.menu_code = 'MATERIALS_STOCK_OPENING_STATUS'
  JOIN public.tb_role_menu_permission rp ON rp.menu_id = s.menu_id
 WHERE n.menu_code = 'MATERIALS_STOCK_STATUS'
ON CONFLICT DO NOTHING;

COMMIT;

-- 확인(읽기 전용)
-- SELECT tenant_id, menu_id, menu_code, menu_nm, menu_url, sort_order FROM tb_menu WHERE menu_code = 'MATERIALS_STOCK_STATUS';
