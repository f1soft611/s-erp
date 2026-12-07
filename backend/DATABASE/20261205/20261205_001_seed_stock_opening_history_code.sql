-- 20261205_001 변경 이력 문서 종류 공통코드 STOCK_OPENING(기초재고) 추가
-- 대상 그룹: CHANGE_DOC_TYPE. 상위 항목은 CHANGE_MODULE의 MATERIALS(구매자재)이다(20261202_010 계층 방식, 20261204_014 Location과 같음).
-- 그룹·계층이 없는 테넌트는 건너뛴다(NOTICE). 이미 있는 항목은 변경하지 않는다(ON CONFLICT DO NOTHING).
-- 코드는 ChangeDoc enum 이름, 이름은 화면 표시명이다.
-- rollback: db/migrations/20261205_1102_seed_stock_opening_history_code_rollback.sql
BEGIN;

LOCK TABLE public.tb_common_code_group, public.tb_common_code_item IN SHARE ROW EXCLUSIVE MODE;

INSERT INTO public.tb_common_code_item (
    tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at, parent_item_id
)
SELECT doc_group.tenant_id, doc_group.common_code_group_id, 'STOCK_OPENING', '기초재고',
       'history-code-seed:20261205-001', 180, 'Y', module_item.common_code_item_id
  FROM public.tb_common_code_group doc_group
  JOIN public.tb_common_code_item module_item
    ON module_item.group_id = doc_group.parent_group_id
   AND module_item.tenant_id = doc_group.tenant_id
   AND module_item.item_code = 'MATERIALS'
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
            AND i.item_code = 'STOCK_OPENING');
    IF skipped > 0 THEN
        RAISE NOTICE 'CHANGE_DOC_TYPE 계층(20261202_001·010)이 없어 % 개 테넌트를 건너뛰었습니다.', skipped;
    END IF;
END
$notice$;

COMMIT;
