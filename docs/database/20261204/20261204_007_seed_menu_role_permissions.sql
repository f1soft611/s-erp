-- 작업장별 작업자등록(PR_WORKPLACE_WORKER)·공정별 불량등록(PR_PROCESS_DEFECT) 메뉴에
-- 기존 공정관리(PR_PROCESS)와 같은 역할·권한을 복제한다.
-- 재실행해도 안전하다(이미 있는 행은 건너뜀). 메뉴 seed(20261204_003, 20261204_004) 이후 실행한다.
BEGIN;

INSERT INTO public.tb_role_menu_permission (role_id, menu_id, permission_id)
SELECT rp.role_id, n.menu_id, rp.permission_id
  FROM (VALUES
      ('PR_WORKPLACE_WORKER', 'PR_PROCESS'),
      ('PR_PROCESS_DEFECT', 'PR_PROCESS')
  ) AS m(new_code, src_code)
  JOIN public.tb_menu n ON n.menu_code = m.new_code
  JOIN public.tb_menu s ON s.menu_code = m.src_code AND s.tenant_id = n.tenant_id
  JOIN public.tb_role_menu_permission rp ON rp.menu_id = s.menu_id
ON CONFLICT DO NOTHING;

COMMIT;
