-- 20261214_0001 변경 이력 공통코드에 생산(PRODUCTION) 모듈·문서종류 2건 추가
-- 대상 그룹: CHANGE_MODULE(모듈 PRODUCTION 신규), CHANGE_DOC_TYPE(PRODUCTION_PACKAGE/PRODUCTION_BATCH, 상위=PRODUCTION).
-- 코드는 ChangeDoc enum 이름(backend/.../system/history/change/service/ChangeDoc.java), 이름은 화면 표시명이다.
-- 설정>시스템>이력관리 화면의 "모듈"/"문서 종류" 필터에서 쓰인다. 이력 조회 자체(ChangeHistoryPanel)는 이 코드 없이도 동작한다 —
-- 이 스크립트가 없어도 기능이 막히지는 않고, 필터 목록에만 안 보인다.
-- 그룹이 없는 테넌트는 건너뛴다(NOTICE). 이미 있는 항목은 변경하지 않는다(ON CONFLICT DO NOTHING).
-- rollback: db/migrations/20261214_0001_seed_production_history_code_rollback.sql
BEGIN;

LOCK TABLE public.tb_common_code_group, public.tb_common_code_item IN SHARE ROW EXCLUSIVE MODE;

-- 1) CHANGE_MODULE에 PRODUCTION(생산관리) 모듈 추가(최상위, sort_order는 기존 SALES(10)~GROUPWARE(60) 다음인 70).
INSERT INTO public.tb_common_code_item (
    tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, parent_item_id
)
SELECT module_group.tenant_id, module_group.common_code_group_id, 'PRODUCTION', '생산관리',
       'history-code-seed:20261214-0001', 70, 'Y', NULL
  FROM public.tb_common_code_group module_group
 WHERE module_group.group_code = 'CHANGE_MODULE'
ON CONFLICT (group_id, item_code) DO NOTHING;

-- 2) CHANGE_DOC_TYPE에 PRODUCTION_PACKAGE(포장계획)/PRODUCTION_BATCH(배합계획) 추가, 상위는 방금 넣은 PRODUCTION 모듈.
INSERT INTO public.tb_common_code_item (
    tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, parent_item_id
)
SELECT doc_group.tenant_id, doc_group.common_code_group_id, 'PRODUCTION_PACKAGE', '포장계획',
       'history-code-seed:20261214-0001', 190, 'Y', module_item.common_code_item_id
  FROM public.tb_common_code_group doc_group
  JOIN public.tb_common_code_item module_item
    ON module_item.group_id = doc_group.parent_group_id
   AND module_item.tenant_id = doc_group.tenant_id
   AND module_item.item_code = 'PRODUCTION'
 WHERE doc_group.group_code = 'CHANGE_DOC_TYPE'
ON CONFLICT (group_id, item_code) DO NOTHING;

INSERT INTO public.tb_common_code_item (
    tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, parent_item_id
)
SELECT doc_group.tenant_id, doc_group.common_code_group_id, 'PRODUCTION_BATCH', '배합계획',
       'history-code-seed:20261214-0001', 200, 'Y', module_item.common_code_item_id
  FROM public.tb_common_code_group doc_group
  JOIN public.tb_common_code_item module_item
    ON module_item.group_id = doc_group.parent_group_id
   AND module_item.tenant_id = doc_group.tenant_id
   AND module_item.item_code = 'PRODUCTION'
 WHERE doc_group.group_code = 'CHANGE_DOC_TYPE'
ON CONFLICT (group_id, item_code) DO NOTHING;

DO $notice$
DECLARE
    skipped_module BIGINT;
    skipped_doc_type BIGINT;
BEGIN
    SELECT count(*) INTO skipped_module
      FROM public.tb_tenant t
     WHERE NOT EXISTS (
         SELECT 1 FROM public.tb_common_code_group g
           JOIN public.tb_common_code_item i ON i.group_id = g.common_code_group_id
          WHERE g.tenant_id = t.tenant_id AND g.group_code = 'CHANGE_MODULE'
            AND i.item_code = 'PRODUCTION');
    IF skipped_module > 0 THEN
        RAISE NOTICE 'CHANGE_MODULE 그룹이 없어 % 개 테넌트를 건너뛰었습니다(PRODUCTION 모듈).', skipped_module;
    END IF;

    SELECT count(*) INTO skipped_doc_type
      FROM public.tb_tenant t
     WHERE NOT EXISTS (
         SELECT 1 FROM public.tb_common_code_group g
           JOIN public.tb_common_code_item i ON i.group_id = g.common_code_group_id
          WHERE g.tenant_id = t.tenant_id AND g.group_code = 'CHANGE_DOC_TYPE'
            AND i.item_code = 'PRODUCTION_PACKAGE');
    IF skipped_doc_type > 0 THEN
        RAISE NOTICE 'CHANGE_DOC_TYPE 계층이 없거나 PRODUCTION 모듈이 없어 % 개 테넌트를 건너뛰었습니다(문서종류).', skipped_doc_type;
    END IF;
END
$notice$;

COMMIT;

-- 확인용(적용 후 사용자가 직접 실행):
-- SELECT g.group_code, i.item_code, i.item_nm, i.parent_item_id
--   FROM tb_common_code_group g JOIN tb_common_code_item i ON i.group_id = g.common_code_group_id
--  WHERE g.group_code IN ('CHANGE_MODULE','CHANGE_DOC_TYPE') AND i.item_code LIKE 'PRODUCTION%'
--  ORDER BY g.group_code, i.sort_order;
