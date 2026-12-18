-- docs/database/20261218/20261218_001_seed_purchase_calendar_menu.sql
-- 20261218_001 구매 종합캘린더 메뉴 seed
-- 1) 구매자재관리(materials) 모듈 최상위(parent_menu_id NULL)에 "구매 종합캘린더"(PURCHASE_CALENDAR)를 추가한다.
--    URL /materials/purchase-calendar, sort_order -1.
--    URL 마지막 세그먼트(purchase-calendar)는 영업 종합캘린더(/sales/calendar -> pageKey=calendar)와
--    겹치지 않도록 일부러 다르게 잡았다(대시보드 pageContentMap 키 충돌 방지, 계획서 Global Constraints 참고).
-- 2) 권한은 발주현황(MATERIALS_ORDER_STATUS)의 역할·권한 행을 복제한다.
--    이 화면은 조회 전용이며 API도 로그인 사용자 기준이므로, 메뉴 노출은 READ 권한으로 결정된다.
-- 근거: docs/superpowers/specs/2026-12-18-purchase-calendar-design.md
-- 재실행해도 안전하다(이미 있는 행은 건너뜀). 화면 코드 반영 후 실행한다.
-- 선행 스크립트: 없음(기존 MATERIALS_ORDER_STATUS 메뉴가 있어야 한다)
-- 롤백: 20261218_001_seed_purchase_calendar_menu_rollback.sql
-- 적용: 중앙 DB 오너가 직접 실행한다(에이전트는 적용하지 않는다).
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.tb_menu WHERE menu_code = 'MATERIALS_ORDER_STATUS') THEN
        RAISE EXCEPTION '선행 메뉴 MATERIALS_ORDER_STATUS 가 없습니다.';
    END IF;
END
$preflight$;

INSERT INTO public.tb_menu (
    tenant_id, module_id, parent_menu_id, menu_code, menu_nm,
    menu_url, icon_nm, sort_order, use_at, menu_dc
)
SELECT s.tenant_id, s.module_id, NULL, 'PURCHASE_CALENDAR', '구매 종합캘린더',
       '/materials/purchase-calendar', s.icon_nm, -1, s.use_at,
       '발주부터 가입고·검사·입고·매입마감까지 진행 상태를 달력·타임라인으로 조회합니다.'
  FROM public.tb_menu s
 WHERE s.menu_code = 'MATERIALS_ORDER_STATUS'
ON CONFLICT (tenant_id, menu_code) DO NOTHING;

INSERT INTO public.tb_menu_permission (menu_id, permission_id)
SELECT n.menu_id, mp.permission_id
  FROM public.tb_menu n
  JOIN public.tb_menu s ON s.tenant_id = n.tenant_id AND s.menu_code = 'MATERIALS_ORDER_STATUS'
  JOIN public.tb_menu_permission mp ON mp.menu_id = s.menu_id
 WHERE n.menu_code = 'PURCHASE_CALENDAR'
ON CONFLICT (menu_id, permission_id) DO NOTHING;

INSERT INTO public.tb_role_menu_permission (role_id, menu_id, permission_id)
SELECT rp.role_id, n.menu_id, rp.permission_id
  FROM public.tb_menu n
  JOIN public.tb_menu s ON s.tenant_id = n.tenant_id AND s.menu_code = 'MATERIALS_ORDER_STATUS'
  JOIN public.tb_role_menu_permission rp ON rp.menu_id = s.menu_id
 WHERE n.menu_code = 'PURCHASE_CALENDAR'
ON CONFLICT DO NOTHING;

COMMIT;

-- 확인(읽기 전용)
-- SELECT tenant_id, menu_id, menu_code, menu_nm, menu_url, sort_order, parent_menu_id FROM tb_menu WHERE menu_code = 'PURCHASE_CALENDAR';
-- SELECT m.tenant_id, rmp.role_id, array_agg(rmp.permission_id ORDER BY rmp.permission_id) FROM tb_role_menu_permission rmp JOIN tb_menu m ON m.menu_id = rmp.menu_id WHERE m.menu_code = 'PURCHASE_CALENDAR' GROUP BY m.tenant_id, rmp.role_id ORDER BY 1, 2;
