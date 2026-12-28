-- 20261228_1500 플랫폼 관리 > 테넌트관리 메뉴 seed (중앙 DB, 오너 적용)
-- 목적: 환경설정(SETTINGS) 모듈에 그룹 ST_PLATFORM(플랫폼 관리)과 화면 ST_TENANT(테넌트관리, /settings/platform/tenants)를 추가한다.
-- 대상: tb_menu 2행, tb_menu_permission(조회·등록·수정), tb_role_menu_permission(PLATFORM_ADMIN 역할만). 스키마 변경 없음.
-- 영향 범위: 플랫폼 관리자(PLATFORM_ADMIN) 역할이 있는 테넌트만. 두 메뉴는 플랫폼 전용(platform_only_at='Y').
-- 재실행해도 안전하다(이미 있는 행은 건너뜀). 화면 코드 배포 후 실행한다.
-- rollback: db/migrations/20261228_1500_seed_tenant_management_menu_rollback.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.tb_module m
          JOIN public.tb_role r ON r.tenant_id = m.tenant_id AND r.role_code = 'PLATFORM_ADMIN'
         WHERE m.module_code = 'SETTINGS'
    ) THEN
        RAISE EXCEPTION 'SETTINGS 모듈과 PLATFORM_ADMIN 역할이 있는 테넌트가 없습니다.';
    END IF;
END
$guard$;

-- 1) 그룹 메뉴(시스템 관리 다음 순서)
INSERT INTO public.tb_menu (tenant_id, module_id, parent_menu_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at)
SELECT m.tenant_id, m.module_id, NULL, 'ST_PLATFORM', '플랫폼 관리', '/settings/platform', NULL, 2, 'Y', '플랫폼 운영 기능', 'Y'
  FROM public.tb_module m
  JOIN public.tb_role r ON r.tenant_id = m.tenant_id AND r.role_code = 'PLATFORM_ADMIN'
 WHERE m.module_code = 'SETTINGS'
ON CONFLICT (tenant_id, menu_code) DO NOTHING;

-- 2) 화면 메뉴
INSERT INTO public.tb_menu (tenant_id, module_id, parent_menu_id, menu_code, menu_nm, menu_url, icon_nm, sort_order, use_at, menu_dc, platform_only_at)
SELECT g.tenant_id, g.module_id, g.menu_id, 'ST_TENANT', '테넌트관리', '/settings/platform/tenants', NULL, 10, 'Y',
       '테넌트와 테넌트별 데이터베이스를 관리합니다.', 'Y'
  FROM public.tb_menu g
 WHERE g.menu_code = 'ST_PLATFORM'
ON CONFLICT (tenant_id, menu_code) DO NOTHING;

-- 3) 메뉴가 제공하는 기능: 조회·등록·수정
INSERT INTO public.tb_menu_permission (menu_id, permission_id)
SELECT m.menu_id, p.permission_id
  FROM public.tb_menu m
  JOIN public.tb_permission p ON p.permission_code IN ('READ', 'CREATE', 'UPDATE')
 WHERE m.menu_code = 'ST_TENANT'
ON CONFLICT DO NOTHING;

-- 4) 플랫폼 관리자 역할에만 부여
INSERT INTO public.tb_role_menu_permission (role_id, menu_id, permission_id)
SELECT r.role_id, m.menu_id, p.permission_id
  FROM public.tb_menu m
  JOIN public.tb_role r ON r.tenant_id = m.tenant_id AND r.role_code = 'PLATFORM_ADMIN'
  JOIN public.tb_permission p ON p.permission_code IN ('READ', 'CREATE', 'UPDATE')
 WHERE m.menu_code = 'ST_TENANT'
ON CONFLICT DO NOTHING;

COMMIT;

-- 확인(읽기 전용)
-- SELECT menu_code, menu_nm, menu_url, parent_menu_id, platform_only_at FROM tb_menu WHERE menu_code IN ('ST_PLATFORM','ST_TENANT');
