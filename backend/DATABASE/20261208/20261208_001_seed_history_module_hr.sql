-- [적용 전] 2026-12-08 변경 이력 모듈(CHANGE_MODULE)에 인사관리(HR) 추가와 사원·부서 연결
-- 배경: s-erp_central(운영)에는 CHANGE_MODULE에 HR(인사관리, 정렬순서 50) 항목이 있고
--   CHANGE_DOC_TYPE의 EMPLOYEE(사원)·DEPARTMENT(부서)가 그 밑에 연결되어 있으나,
--   그걸 넣은 스크립트가 저장소에 없었다(20261202_010 계층 시드는 SALES·MATERIALS·QUALITY·COMMON만 다룬다).
--   이 스크립트는 그 상태를 공식 기록·재현 가능하게 만든다.
-- 대상 그룹: CHANGE_MODULE, CHANGE_DOC_TYPE. 그룹 자체는 20261202_001이 만든다.
-- 선행: 20261202_001(그룹 시드), 20261202_005(EMPLOYEE 문서종류), 20261202_007(DEPARTMENT 문서종류)
-- 모든 테넌트 대상. HR 항목은 ON CONFLICT DO NOTHING, 연결은 parent_item_id가 비어 있을 때만 채운다 —
--   이미 반영된 환경(운영)에서 다시 실행해도 아무것도 바뀌지 않아 안전하다.
BEGIN;

LOCK TABLE public.tb_common_code_group, public.tb_common_code_item IN SHARE ROW EXCLUSIVE MODE;

-- 1) CHANGE_MODULE에 HR(인사관리) 항목 추가
INSERT INTO public.tb_common_code_item (tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at)
SELECT g.tenant_id, g.common_code_group_id, 'HR', '인사관리', 'history-module-seed:20261208-001', 50, 'Y'
FROM public.tb_common_code_group g
WHERE g.group_code = 'CHANGE_MODULE'
ON CONFLICT (group_id, item_code) DO NOTHING;

-- 2) CHANGE_DOC_TYPE의 EMPLOYEE·DEPARTMENT를 HR 밑으로 연결(상위가 비어 있는 경우만)
UPDATE public.tb_common_code_item child
   SET parent_item_id = hr.common_code_item_id
  FROM public.tb_common_code_group doc_group
  JOIN public.tb_common_code_group module_group
    ON module_group.tenant_id = doc_group.tenant_id AND module_group.group_code = 'CHANGE_MODULE'
  JOIN public.tb_common_code_item hr
    ON hr.group_id = module_group.common_code_group_id AND hr.item_code = 'HR'
 WHERE child.group_id = doc_group.common_code_group_id
   AND doc_group.group_code = 'CHANGE_DOC_TYPE'
   AND child.item_code IN ('EMPLOYEE', 'DEPARTMENT')
   AND child.parent_item_id IS NULL;

COMMIT;

-- 확인(읽기 전용)
-- SELECT i.item_code, i.item_nm, p.item_code AS parent_code
--   FROM tb_common_code_item i
--   JOIN tb_common_code_group g ON g.common_code_group_id = i.group_id AND g.group_code = 'CHANGE_DOC_TYPE'
--   LEFT JOIN tb_common_code_item p ON p.common_code_item_id = i.parent_item_id
--  WHERE i.item_code IN ('EMPLOYEE', 'DEPARTMENT');  -- parent_code가 둘 다 'HR'이어야 한다
