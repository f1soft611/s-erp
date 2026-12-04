-- 20261204_007_seed_menu_role_permissions.sql 롤백.
-- 두 신규 메뉴에 부여된 역할 권한만 제거한다(메뉴 자체, 원본 PR_PROCESS 권한은 건드리지 않는다).
BEGIN;

DELETE FROM public.tb_role_menu_permission rmp
 USING public.tb_menu m
 WHERE rmp.menu_id = m.menu_id
   AND m.menu_code IN ('PR_WORKPLACE_WORKER', 'PR_PROCESS_DEFECT');

COMMIT;
