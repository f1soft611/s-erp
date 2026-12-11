-- 20261211_0003 생산지시현황 메뉴 seed
-- 1) 기존 생산지시관리(PR_ORDER) 메뉴 그룹 아래 하위 메뉴로 PR_ORDER_STATUS(생산지시현황, /pr/order/status)를 추가한다.
-- 2) 권한은 같은 그룹의 PR_ORDER_CREATE(생산지시등록) 권한을 복제한다.
-- 근거: docs/spec/20261211/20261211_001_생산지시등록_재설계_상세사양서.md 1.2
-- 영향 범위: tb_menu 1행 추가, tb_role_menu_permission 복제 추가.
-- 재실행해도 안전하다(이미 있는 행은 건너뜀). 화면 코드 반영 후 실행한다.
-- 선행 스크립트: 20261210_1602_seed_production_order_menu.sql(생산지시관리 메뉴 그룹 PR_ORDER·PR_ORDER_CREATE가 이미 있어야 함)
-- 롤백: 20261211_0003_production_order_status_menu_rollback.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.tb_menu WHERE menu_code = 'PR_ORDER') THEN
        RAISE EXCEPTION '선행 메뉴 PR_ORDER 가 없습니다. 선행 스크립트를 먼저 적용하십시오.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.tb_menu WHERE menu_code = 'PR_ORDER_CREATE') THEN
        RAISE EXCEPTION '선행 메뉴 PR_ORDER_CREATE 가 없습니다. 선행 스크립트를 먼저 적용하십시오.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.tb_menu WHERE menu_code = 'PR_ORDER_STATUS') THEN
        RAISE EXCEPTION 'PR_ORDER_STATUS 메뉴가 이미 있습니다.';
    END IF;
END
$preflight$;

INSERT INTO public.tb_menu (
    tenant_id, module_id, parent_menu_id, menu_code, menu_nm,
    menu_url, icon_nm, sort_order, use_at, menu_dc
)
SELECT g.tenant_id, g.module_id, g.menu_id, 'PR_ORDER_STATUS', '생산지시현황',
       '/pr/order/status', s.icon_nm, 20, s.use_at,
       '생산지시 등록 현황을 조회합니다.'
  FROM public.tb_menu g
  JOIN public.tb_menu s ON s.menu_code = 'PR_ORDER_CREATE' AND s.tenant_id = g.tenant_id
 WHERE g.menu_code = 'PR_ORDER'
ON CONFLICT (tenant_id, menu_code) DO NOTHING;

-- 권한 복제(PR_ORDER_CREATE 기준)
INSERT INTO public.tb_role_menu_permission (role_id, menu_id, permission_id)
SELECT rp.role_id, n.menu_id, rp.permission_id
  FROM public.tb_menu n
  JOIN public.tb_menu s ON s.tenant_id = n.tenant_id AND s.menu_code = 'PR_ORDER_CREATE'
  JOIN public.tb_role_menu_permission rp ON rp.menu_id = s.menu_id
 WHERE n.menu_code = 'PR_ORDER_STATUS'
ON CONFLICT DO NOTHING;

COMMIT;

-- 확인(읽기 전용)
-- SELECT tenant_id, menu_id, menu_code, menu_nm, menu_url, sort_order, parent_menu_id FROM tb_menu WHERE menu_code LIKE 'PR_ORDER%' ORDER BY menu_code;
-- SELECT menu_code, role_id, permission_id FROM tb_role_menu_permission rmp JOIN tb_menu m ON m.menu_id = rmp.menu_id WHERE m.menu_code = 'PR_ORDER_STATUS' ORDER BY role_id, permission_id;
