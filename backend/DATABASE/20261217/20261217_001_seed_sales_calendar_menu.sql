-- 20261217_001 영업 종합캘린더 메뉴 seed
-- 1) 영업관리(sales) 모듈 최상위(parent_menu_id NULL)에 "영업 종합캘린더"(SALES_CALENDAR)를 추가한다.
--    URL /sales/calendar, sort_order -1 (기존 최상위 SALES_MASTER=0 보다 앞 = 영업관리 맨 위).
--    그룹웨어 "나의 담당업무"(GW_OVERVIEW)처럼 그룹 없이 단독 메뉴로 둔다.
-- 2) 권한은 출하계획현황(SALES_DELIVERY_PLAN_STATUS)의 역할·권한 행을 복제한다.
--    (2026-12-17 MCP 확인: tenant 1 기준 role 1·5 = permission 1,5 / role 3 = permission 1~5)
--    이 화면은 조회 전용이며 API도 로그인 사용자 기준이므로, 메뉴 노출은 READ 권한으로 결정된다.
-- 근거: docs/spec/20261217/20261217_003_영업종합캘린더_상세사양서.md
-- 재실행해도 안전하다(이미 있는 행은 건너뜀). 화면 코드 반영 후 실행한다.
-- 선행 스크립트: 없음(기존 SALES_DELIVERY_PLAN_STATUS 메뉴가 있어야 한다)
-- 롤백: 20261217_001_seed_sales_calendar_menu_rollback.sql
-- 적용: 중앙 DB 오너가 직접 실행한다(에이전트는 적용하지 않음).
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.tb_menu WHERE menu_code = 'SALES_DELIVERY_PLAN_STATUS') THEN
        RAISE EXCEPTION '선행 메뉴 SALES_DELIVERY_PLAN_STATUS 가 없습니다.';
    END IF;
END
$preflight$;

INSERT INTO public.tb_menu (
    tenant_id, module_id, parent_menu_id, menu_code, menu_nm,
    menu_url, icon_nm, sort_order, use_at, menu_dc
)
SELECT s.tenant_id, s.module_id, NULL, 'SALES_CALENDAR', '영업 종합캘린더',
       '/sales/calendar', s.icon_nm, -1, s.use_at,
       '수주납기와 출하계획을 달력·업체별 타임라인으로 보고 출하·명세서·매출마감 진행 상태를 조회합니다.'
  FROM public.tb_menu s
 WHERE s.menu_code = 'SALES_DELIVERY_PLAN_STATUS'
ON CONFLICT (tenant_id, menu_code) DO NOTHING;

-- 역할관리 화면이 고르는 메뉴별 권한 종류(tb_menu_permission)도 같은 메뉴에서 복제한다.
INSERT INTO public.tb_menu_permission (menu_id, permission_id)
SELECT n.menu_id, mp.permission_id
  FROM public.tb_menu n
  JOIN public.tb_menu s ON s.tenant_id = n.tenant_id AND s.menu_code = 'SALES_DELIVERY_PLAN_STATUS'
  JOIN public.tb_menu_permission mp ON mp.menu_id = s.menu_id
 WHERE n.menu_code = 'SALES_CALENDAR'
ON CONFLICT (menu_id, permission_id) DO NOTHING;

-- 권한 복제(SALES_DELIVERY_PLAN_STATUS 기준)
INSERT INTO public.tb_role_menu_permission (role_id, menu_id, permission_id)
SELECT rp.role_id, n.menu_id, rp.permission_id
  FROM public.tb_menu n
  JOIN public.tb_menu s ON s.tenant_id = n.tenant_id AND s.menu_code = 'SALES_DELIVERY_PLAN_STATUS'
  JOIN public.tb_role_menu_permission rp ON rp.menu_id = s.menu_id
 WHERE n.menu_code = 'SALES_CALENDAR'
ON CONFLICT DO NOTHING;

COMMIT;

-- 확인(읽기 전용)
-- SELECT tenant_id, menu_id, menu_code, menu_nm, menu_url, sort_order, parent_menu_id FROM tb_menu WHERE menu_code = 'SALES_CALENDAR';
-- SELECT m.tenant_id, rmp.role_id, array_agg(rmp.permission_id ORDER BY rmp.permission_id) FROM tb_role_menu_permission rmp JOIN tb_menu m ON m.menu_id = rmp.menu_id WHERE m.menu_code = 'SALES_CALENDAR' GROUP BY m.tenant_id, rmp.role_id ORDER BY 1, 2;
