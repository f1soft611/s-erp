-- 20261208_1001 변경 이력 모듈 HR(인사관리) 추가와 EMPLOYEE·DEPARTMENT 상위 연결 (개발 DB 전용)
-- 목적: s-erp_central(운영)에는 CHANGE_MODULE에 HR(인사관리, 정렬 50)이 있고 EMPLOYEE·DEPARTMENT가 연결돼 있으나,
--   저장소 스크립트(20261202_010)에는 HR이 없어 개발 DB에 없다. 20261208_1000이 연결하지 못한 2행을 마저 맞춘다.
-- 대상: tb_common_code_item(CHANGE_MODULE에 HR 1행 추가, CHANGE_DOC_TYPE의 EMPLOYEE·DEPARTMENT 상위 연결). 스키마 변경 없음.
-- 재실행해도 안전하다. 선행: 20261202_010, 20261208_1000. rollback: db/migrations/20261208_1001_add_history_module_hr_rollback.sql
BEGIN;

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central_dev' THEN
        RAISE EXCEPTION '개발 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at)
SELECT mg.tenant_id, mg.common_code_group_id, 'HR', '인사관리', '', 50, 'Y'
  FROM public.tb_common_code_group mg
 WHERE mg.group_code = 'CHANGE_MODULE'
ON CONFLICT (group_id, item_code) DO NOTHING;

UPDATE public.tb_common_code_item i
   SET parent_item_id = m.common_code_item_id
  FROM public.tb_common_code_group dg
  JOIN public.tb_common_code_group mg ON mg.group_code = 'CHANGE_MODULE' AND mg.tenant_id = dg.tenant_id
  JOIN public.tb_common_code_item m ON m.group_id = mg.common_code_group_id AND m.item_code = 'HR'
 WHERE dg.group_code = 'CHANGE_DOC_TYPE'
   AND i.group_id = dg.common_code_group_id
   AND i.item_code IN ('EMPLOYEE', 'DEPARTMENT')
   AND i.parent_item_id IS NULL;

COMMIT;
