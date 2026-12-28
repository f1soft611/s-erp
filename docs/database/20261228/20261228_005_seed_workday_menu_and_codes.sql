-- 20261228_1901 업무일관리 메뉴·공통코드 seed (중앙 DB, 오너 적용)
-- 목적: 공통코드 WORKDAY_TYPE, 메뉴 CO_WORKDAY(업무일관리)와 권한을 추가한다.
-- 대상: tb_common_code_group, tb_common_code_item, tb_menu, tb_menu_permission, tb_role_menu_permission. 스키마 변경 없음.
-- 영향 범위: 사용 중인 전체 테넌트. CO_COM_CODE 권한(READ/CREATE/UPDATE)이 있는 역할에 같은 권한을 부여한다.
-- 선행 스크립트: 20261228_1900_create_workday_tables.sql. 재실행해도 안전하다.
-- rollback: db/migrations/20261228_1901_seed_workday_menu_and_codes_rollback.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
    IF to_regclass('public.tb_workdate') IS NULL THEN
        RAISE EXCEPTION '20261228_1900 테이블 스크립트를 먼저 적용하세요.';
    END IF;
END
$guard$;

INSERT INTO public.tb_common_code_group (tenant_id, group_code, group_nm, group_dc, sort_order, use_at, module_cd, code_lock_yn)
SELECT t.tenant_id, 'WORKDAY_TYPE', '업무일 유형', '업무일관리 날짜 유형', 0, 'Y', 'COMMON', 'Y'
  FROM public.tb_tenant t
 WHERE t.use_at = 'Y'
ON CONFLICT (tenant_id, group_code) DO NOTHING;

INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, sort_order, use_at)
SELECT g.tenant_id, g.common_code_group_id, s.item_code, s.item_nm, s.sort_order, 'Y'
  FROM public.tb_common_code_group g
 CROSS JOIN (VALUES
        ('WORK', '근무', 10),
        ('PUBLIC_HOLIDAY', '법정공휴일', 20),
        ('COMPANY_HOLIDAY', '회사휴일', 30),
        ('SUBSTITUTE_HOLIDAY', '대체공휴일', 40),
        ('SPECIAL_WORK', '특근', 50)
      ) AS s(item_code, item_nm, sort_order)
 WHERE g.group_code = 'WORKDAY_TYPE'
ON CONFLICT (group_id, item_code) DO NOTHING;

INSERT INTO public.tb_menu (tenant_id, module_id, parent_menu_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at)
SELECT p.tenant_id, p.module_id, p.menu_id, 'CO_WORKDAY', '업무일관리', '/co/master/workday', NULL, 70, 'Y',
       '휴무일과 영업일을 지정합니다.', 'N'
  FROM public.tb_menu p
 WHERE p.menu_code = 'CO_COMMON'
ON CONFLICT (tenant_id, menu_code) DO NOTHING;

INSERT INTO public.tb_menu_permission (menu_id, permission_id)
SELECT m.menu_id, p.permission_id
  FROM public.tb_menu m
  JOIN public.tb_permission p ON p.permission_code IN ('READ', 'CREATE', 'UPDATE')
 WHERE m.menu_code = 'CO_WORKDAY'
ON CONFLICT DO NOTHING;

INSERT INTO public.tb_role_menu_permission (role_id, menu_id, permission_id)
SELECT rmp.role_id, w.menu_id, rmp.permission_id
  FROM public.tb_menu w
  JOIN public.tb_menu c ON c.tenant_id = w.tenant_id AND c.menu_code = 'CO_COM_CODE'
  JOIN public.tb_role_menu_permission rmp ON rmp.menu_id = c.menu_id
  JOIN public.tb_permission p ON p.permission_id = rmp.permission_id AND p.permission_code IN ('READ', 'CREATE', 'UPDATE')
 WHERE w.menu_code = 'CO_WORKDAY'
ON CONFLICT DO NOTHING;

COMMIT;

-- 확인(읽기 전용)
-- SELECT tenant_id, menu_code, menu_url FROM tb_menu WHERE menu_code = 'CO_WORKDAY';
