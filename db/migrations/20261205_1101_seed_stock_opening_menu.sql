-- 20261205_001 기초재고 메뉴·권한 seed
-- 1) 구매자재 모듈 아래 재고관리 그룹(MATERIALS_STOCK, /materials/stock)을 MATERIALS_OUTBOUND(출고관리)와 같은 모듈·아이콘으로 추가한다.
-- 2) 하위 메뉴: MATERIALS_STOCK_OPENING_CREATE(기초재고등록), MATERIALS_STOCK_OPENING_STATUS(기초재고현황).
-- 3) 권한은 출고 메뉴를 복제한다: 기초재고등록 ← MATERIALS_OUTBOUND_CREATE(READ·CREATE·UPDATE·DELETE),
--    기초재고현황 ← MATERIALS_OUTBOUND_REQUEST_STATUS(READ·EXCEL), 그룹 ← MATERIALS_OUTBOUND.
--    (2026-12-05 MCP: 출고등록 READ·CREATE·UPDATE·DELETE, 출고의뢰별출고현황 READ·EXCEL, 출고관리 그룹은 권한 행 없음)
-- 근거: docs/spec/20261205/20261205_001_기초재고입력_상세사양서.md 2절
-- 재실행해도 안전하다(이미 있는 행은 건너뜀). 화면 코드 반영 후 실행한다.
-- rollback: db/migrations/20261205_1101_seed_stock_opening_menu_rollback.sql
BEGIN;

INSERT INTO public.tb_menu (
    tenant_id, module_id, parent_menu_id, menu_code, menu_nm,
    menu_url, icon_nm, sort_order, use_at, menu_dc
)
SELECT o.tenant_id, o.module_id, NULL, 'MATERIALS_STOCK', '재고관리',
       '/materials/stock', o.icon_nm, 50, o.use_at,
       '재고 기초 데이터를 입력하고 조회합니다.'
  FROM public.tb_menu o
 WHERE o.menu_code = 'MATERIALS_OUTBOUND'
ON CONFLICT (tenant_id, menu_code) DO NOTHING;

INSERT INTO public.tb_menu (
    tenant_id, module_id, parent_menu_id, menu_code, menu_nm,
    menu_url, icon_nm, sort_order, use_at, menu_dc
)
SELECT g.tenant_id, g.module_id, g.menu_id, 'MATERIALS_STOCK_OPENING_CREATE', '기초재고등록',
       '/materials/stock/opening-create', s.icon_nm, 10, s.use_at,
       '재고 도입 시점의 실물 재고를 화면 또는 엑셀로 입력합니다.'
  FROM public.tb_menu g
  JOIN public.tb_menu s ON s.menu_code = 'MATERIALS_OUTBOUND_CREATE' AND s.tenant_id = g.tenant_id
 WHERE g.menu_code = 'MATERIALS_STOCK'
ON CONFLICT (tenant_id, menu_code) DO NOTHING;

INSERT INTO public.tb_menu (
    tenant_id, module_id, parent_menu_id, menu_code, menu_nm,
    menu_url, icon_nm, sort_order, use_at, menu_dc
)
SELECT g.tenant_id, g.module_id, g.menu_id, 'MATERIALS_STOCK_OPENING_STATUS', '기초재고현황',
       '/materials/stock/opening-status', s.icon_nm, 20, s.use_at,
       '입력한 기초재고를 조회하고 수정·취소합니다.'
  FROM public.tb_menu g
  JOIN public.tb_menu s ON s.menu_code = 'MATERIALS_OUTBOUND_REQUEST_STATUS' AND s.tenant_id = g.tenant_id
 WHERE g.menu_code = 'MATERIALS_STOCK'
ON CONFLICT (tenant_id, menu_code) DO NOTHING;

-- 권한 복제
INSERT INTO public.tb_role_menu_permission (role_id, menu_id, permission_id)
SELECT rp.role_id, n.menu_id, rp.permission_id
  FROM public.tb_menu n
  JOIN public.tb_menu s ON s.tenant_id = n.tenant_id
   AND s.menu_code = CASE n.menu_code
        WHEN 'MATERIALS_STOCK' THEN 'MATERIALS_OUTBOUND'
        WHEN 'MATERIALS_STOCK_OPENING_CREATE' THEN 'MATERIALS_OUTBOUND_CREATE'
        WHEN 'MATERIALS_STOCK_OPENING_STATUS' THEN 'MATERIALS_OUTBOUND_REQUEST_STATUS'
   END
  JOIN public.tb_role_menu_permission rp ON rp.menu_id = s.menu_id
 WHERE n.menu_code IN ('MATERIALS_STOCK', 'MATERIALS_STOCK_OPENING_CREATE', 'MATERIALS_STOCK_OPENING_STATUS')
ON CONFLICT DO NOTHING;

COMMIT;

-- 확인(읽기 전용)
-- SELECT tenant_id, menu_id, menu_code, menu_nm, menu_url, sort_order, parent_menu_id FROM tb_menu WHERE menu_code LIKE 'MATERIALS_STOCK%' ORDER BY menu_code;
