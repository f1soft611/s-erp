-- 20261210_001 생산지시등록 메뉴 seed
-- 1) 기존 생산관리(PRODUCTION) 모듈 아래 "생산지시관리"(PR_ORDER) 그룹을 PR_MASTER와 같은 깊이로 추가한다.
-- 2) 하위 메뉴: PR_ORDER_CREATE(생산지시등록, /pr/order/create).
-- 3) 권한은 같은 모듈의 PR_PROCESS(공정관리, READ/CREATE/UPDATE/DELETE/EXCEL 전체)를 복제한다.
--    (2026-12-10 MCP 확인: PR_MASTER는 그룹이라 권한 행 없음, PR_PROCESS는 role_id 1·3에 permission_id 1~5 전체)
-- 근거: docs/spec/20261210/20261210_001_생산지시등록_상세사양서.md 1.7
-- 재실행해도 안전하다(이미 있는 행은 건너뜀). 화면 코드 반영 후 실행한다.
-- 선행 스크립트: 없음(기존 PRODUCTION 모듈·PR_MASTER/PR_PROCESS 메뉴가 이미 있어야 한다)
-- 롤백: 20261210_1602_seed_production_order_menu_rollback.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.tb_menu WHERE menu_code = 'PR_MASTER') THEN
        RAISE EXCEPTION '선행 메뉴 PR_MASTER 가 없습니다.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.tb_menu WHERE menu_code = 'PR_PROCESS') THEN
        RAISE EXCEPTION '선행 메뉴 PR_PROCESS 가 없습니다.';
    END IF;
END
$preflight$;

INSERT INTO public.tb_menu (
    tenant_id, module_id, parent_menu_id, menu_code, menu_nm,
    menu_url, icon_nm, sort_order, use_at, menu_dc
)
SELECT o.tenant_id, o.module_id, NULL, 'PR_ORDER', '생산지시관리',
       '/pr/order', o.icon_nm, 20, o.use_at,
       '생산지시(포장계획·공정계획)를 등록하고 조회합니다.'
  FROM public.tb_menu o
 WHERE o.menu_code = 'PR_MASTER'
ON CONFLICT (tenant_id, menu_code) DO NOTHING;

INSERT INTO public.tb_menu (
    tenant_id, module_id, parent_menu_id, menu_code, menu_nm,
    menu_url, icon_nm, sort_order, use_at, menu_dc
)
SELECT g.tenant_id, g.module_id, g.menu_id, 'PR_ORDER_CREATE', '생산지시등록',
       '/pr/order/create', s.icon_nm, 10, s.use_at,
       '포장계획·공정계획을 등록하고 작업표준서 기준 소요량을 계산합니다.'
  FROM public.tb_menu g
  JOIN public.tb_menu s ON s.menu_code = 'PR_PROCESS' AND s.tenant_id = g.tenant_id
 WHERE g.menu_code = 'PR_ORDER'
ON CONFLICT (tenant_id, menu_code) DO NOTHING;

-- 권한 복제(PR_PROCESS 기준)
INSERT INTO public.tb_role_menu_permission (role_id, menu_id, permission_id)
SELECT rp.role_id, n.menu_id, rp.permission_id
  FROM public.tb_menu n
  JOIN public.tb_menu s ON s.tenant_id = n.tenant_id AND s.menu_code = 'PR_PROCESS'
  JOIN public.tb_role_menu_permission rp ON rp.menu_id = s.menu_id
 WHERE n.menu_code = 'PR_ORDER_CREATE'
ON CONFLICT DO NOTHING;

COMMIT;

-- 확인(읽기 전용)
-- SELECT tenant_id, menu_id, menu_code, menu_nm, menu_url, sort_order, parent_menu_id FROM tb_menu WHERE menu_code LIKE 'PR_ORDER%' ORDER BY menu_code;
-- SELECT menu_code, role_id, permission_id FROM tb_role_menu_permission rmp JOIN tb_menu m ON m.menu_id = rmp.menu_id WHERE m.menu_code LIKE 'PR_ORDER%' ORDER BY menu_code, role_id, permission_id;
