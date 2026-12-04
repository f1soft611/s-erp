-- 20261204_003 Location관리 메뉴·권한 seed
-- 1) 메뉴 CO_LOCATION(Location관리)을 CO_WAREHOUSE(창고관리)와 같은 상위(CO_COMMON) 아래, 모든 테넌트에 추가한다.
--    module_id·icon_nm·use_at은 CO_WAREHOUSE 행을 복제한다.
-- 2) 권한은 CO_WAREHOUSE의 역할·권한을 복제한다. 3) UPDATE 권한 역할에는 DELETE를 추가한다.
-- 재실행해도 안전하다(이미 있는 행은 건너뜀). 20261204_003_create_warehouse_location.sql과 화면 코드 반영 후 실행한다.
BEGIN;

INSERT INTO public.tb_menu (
    tenant_id, module_id, parent_menu_id, menu_code, menu_nm,
    menu_url, icon_nm, sort_order, use_at, menu_dc
)
SELECT w.tenant_id, w.module_id, w.parent_menu_id, 'CO_LOCATION', 'Location관리',
       '/co/master/location', w.icon_nm, 61, w.use_at,
       '창고별 Location을 등록하고 품목의 기본 보관위치를 지정합니다.'
  FROM public.tb_menu w
 WHERE w.menu_code = 'CO_WAREHOUSE'
ON CONFLICT (tenant_id, menu_code) DO NOTHING;

INSERT INTO public.tb_role_menu_permission (role_id, menu_id, permission_id)
SELECT rp.role_id, n.menu_id, rp.permission_id
  FROM public.tb_menu n
  JOIN public.tb_menu s ON s.menu_code = 'CO_WAREHOUSE' AND s.tenant_id = n.tenant_id
  JOIN public.tb_role_menu_permission rp ON rp.menu_id = s.menu_id
 WHERE n.menu_code = 'CO_LOCATION'
ON CONFLICT DO NOTHING;

-- 3) 창고관리에는 삭제 기능이 없어 DELETE 권한이 없다. Location 삭제(참조가 있으면 미사용 전환)는
--    창고관리 UPDATE 권한을 가진 역할에 DELETE를 함께 부여한다(2026-12-04 MCP: CO_WAREHOUSE 권한은 READ·CREATE·UPDATE·EXCEL).
INSERT INTO public.tb_role_menu_permission (role_id, menu_id, permission_id)
SELECT rp.role_id, n.menu_id, d.permission_id
  FROM public.tb_menu n
  JOIN public.tb_menu s ON s.menu_code = 'CO_WAREHOUSE' AND s.tenant_id = n.tenant_id
  JOIN public.tb_role_menu_permission rp ON rp.menu_id = s.menu_id
  JOIN public.tb_permission u ON u.permission_id = rp.permission_id AND u.permission_code = 'UPDATE'
  JOIN public.tb_permission d ON d.permission_code = 'DELETE'
 WHERE n.menu_code = 'CO_LOCATION'
ON CONFLICT DO NOTHING;

COMMIT;

-- 확인(읽기 전용)
-- SELECT tenant_id, menu_id, menu_nm, menu_url, sort_order FROM tb_menu WHERE menu_code = 'CO_LOCATION';
