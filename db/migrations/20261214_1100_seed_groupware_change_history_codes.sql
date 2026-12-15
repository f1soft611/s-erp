-- 20261214_002 그룹웨어 변경 이력 공통코드 추가
-- 1) CHANGE_MODULE 에 GROUPWARE(그룹웨어) 모듈 항목 추가
-- 2) CHANGE_DOC_TYPE 에 APPROVAL_DOCUMENT(전자결재 문서)·NOTICE(공지사항)·BOARD_ARCHIVE(자료실)·WORKSPACE_POST(협업공간 글) 추가(상위 항목 GROUPWARE)
-- 코드는 ChangeDoc enum 이름, 이름은 화면 표시명이다. 이미 있는 항목은 바꾸지 않는다(ON CONFLICT DO NOTHING).
-- 그룹·계층(20261202_001·010)이 없는 테넌트는 건너뛴다(NOTICE 로 건수 안내).
-- rollback: db/migrations/20261214_1100_seed_groupware_change_history_codes_rollback.sql
-- 적용: 오너가 확인 후 적용한다(에이전트는 중앙 DB에 적용하지 않는다).
BEGIN;

LOCK TABLE public.tb_common_code_group, public.tb_common_code_item IN SHARE ROW EXCLUSIVE MODE;

INSERT INTO public.tb_common_code_item (
    tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at
)
SELECT module_group.tenant_id, module_group.common_code_group_id, 'GROUPWARE', '그룹웨어',
       'history-code-seed:20261214-002', 60, 'Y'
  FROM public.tb_common_code_group module_group
 WHERE module_group.group_code = 'CHANGE_MODULE'
ON CONFLICT (group_id, item_code) DO NOTHING;

INSERT INTO public.tb_common_code_item (
    tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, parent_item_id
)
SELECT doc_group.tenant_id, doc_group.common_code_group_id, doc.item_code, doc.item_nm,
       'history-code-seed:20261214-002', doc.sort_order, 'Y', module_item.common_code_item_id
  FROM public.tb_common_code_group doc_group
  JOIN public.tb_common_code_item module_item
    ON module_item.group_id = doc_group.parent_group_id
   AND module_item.tenant_id = doc_group.tenant_id
   AND module_item.item_code = 'GROUPWARE'
  CROSS JOIN (VALUES
        ('APPROVAL_DOCUMENT', '전자결재 문서', 190),
        ('NOTICE', '공지사항', 200),
        ('BOARD_ARCHIVE', '자료실', 210),
        ('WORKSPACE_POST', '협업공간 글', 220)
  ) AS doc(item_code, item_nm, sort_order)
 WHERE doc_group.group_code = 'CHANGE_DOC_TYPE'
ON CONFLICT (group_id, item_code) DO NOTHING;

DO $notice$
DECLARE
    skipped BIGINT;
BEGIN
    SELECT count(*) INTO skipped
      FROM public.tb_tenant t
     WHERE NOT EXISTS (
         SELECT 1 FROM public.tb_common_code_group g
           JOIN public.tb_common_code_item i ON i.group_id = g.common_code_group_id
          WHERE g.tenant_id = t.tenant_id AND g.group_code = 'CHANGE_DOC_TYPE'
            AND i.item_code = 'WORKSPACE_POST');
    IF skipped > 0 THEN
        RAISE NOTICE 'CHANGE_MODULE/CHANGE_DOC_TYPE 계층이 없어 % 개 테넌트를 건너뛰었습니다.', skipped;
    END IF;
END
$notice$;

COMMIT;
