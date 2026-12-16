-- 목적: 변경 이력 문서 종류의 빈 약어에 실제 문서번호 접두사를 등록한다.
-- 대상: tb_common_code_item, 이 시드 전용 롤백 백업 테이블.
-- 범위: 기존 CHANGE_MODULE/CHANGE_DOC_TYPE 계층의 19종, 전체 테넌트.
-- 선행: 변경 이력 공통코드 계층 및 item_nm_abbr 컬럼, 각 문서 종류 시드.
-- 기존 값과 누락 항목은 변경하지 않는다. 채번 로직은 변경하지 않는다.
-- 롤백: db/migrations/20261215_1045_seed_change_doc_number_initials_rollback.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF current_database() <> 's-erp_central_dev' THEN
        RAISE EXCEPTION 'This migration is restricted to s-erp_central_dev';
    END IF;
    IF to_regclass('public.migration_20261215_doc_initial_backup') IS NOT NULL THEN
        RAISE EXCEPTION 'Migration backup already exists; do not reapply';
    END IF;
END
$preflight$;

LOCK TABLE public.tb_common_code_group, public.tb_common_code_item IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE doc_initial_seed (
    module_code varchar(50) NOT NULL,
    item_code varchar(50) PRIMARY KEY,
    initial varchar(100) NOT NULL
) ON COMMIT DROP;

INSERT INTO doc_initial_seed (module_code, item_code, initial) VALUES
    ('GROUPWARE', 'APPROVAL_DOCUMENT', 'EA'),
    ('GROUPWARE', 'NOTICE', 'NT'),
    ('GROUPWARE', 'BOARD_ARCHIVE', 'AR'),
    ('GROUPWARE', 'WORKSPACE_POST', 'WS'),
    ('SALES', 'SALES_ORDER', 'SO'),
    ('SALES', 'SALES_QUOTATION', 'QT'),
    ('SALES', 'SALES_DELIVERY_PLAN', 'DP'),
    ('SALES', 'SALES_DELIVERY', 'SD'),
    ('SALES', 'SALES_STATEMENT', 'TS'),
    ('MATERIALS', 'PURCHASE_REQUEST', 'MR'),
    ('MATERIALS', 'PURCHASE_CONFIRM', 'MC'),
    ('MATERIALS', 'PURCHASE_ORDER', 'PO'),
    ('MATERIALS', 'PURCHASE_ARRIVAL', 'MP'),
    ('MATERIALS', 'PURCHASE_RECEIPT', 'MI'),
    ('MATERIALS', 'PURCHASE_OUTBOUND_REQUEST', 'MQ'),
    ('MATERIALS', 'PURCHASE_OUTBOUND', 'MO'),
    ('QUALITY', 'QUALITY_INSPECTION', 'QI'),
    ('STOCK', 'STOCK_OPENING', 'SB'),
    ('COMMON', 'WORK_STANDARD', 'WS');

CREATE TABLE public.migration_20261215_doc_initial_backup (
    common_code_item_id bigint PRIMARY KEY,
    previous_abbr varchar(100),
    seeded_abbr varchar(100) NOT NULL
);

INSERT INTO public.migration_20261215_doc_initial_backup
    (common_code_item_id, previous_abbr, seeded_abbr)
SELECT item.common_code_item_id, item.item_nm_abbr, seed.initial
FROM public.tb_common_code_group doc_group
JOIN public.tb_common_code_group module_group
  ON module_group.common_code_group_id = doc_group.parent_group_id
 AND module_group.tenant_id = doc_group.tenant_id
 AND module_group.group_code = 'CHANGE_MODULE'
JOIN public.tb_common_code_item item
  ON item.group_id = doc_group.common_code_group_id
 AND item.tenant_id = doc_group.tenant_id
JOIN public.tb_common_code_item module_item
  ON module_item.common_code_item_id = item.parent_item_id
 AND module_item.group_id = module_group.common_code_group_id
 AND module_item.tenant_id = doc_group.tenant_id
JOIN doc_initial_seed seed
  ON seed.item_code = item.item_code AND seed.module_code = module_item.item_code
WHERE doc_group.group_code = 'CHANGE_DOC_TYPE'
  AND (item.item_nm_abbr IS NULL OR btrim(item.item_nm_abbr) = '');

UPDATE public.tb_common_code_item item
SET item_nm_abbr = backup.seeded_abbr
FROM public.migration_20261215_doc_initial_backup backup
WHERE item.common_code_item_id = backup.common_code_item_id;

DO $postcheck$
DECLARE
    changed_count bigint;
BEGIN
    SELECT count(*) INTO changed_count FROM public.migration_20261215_doc_initial_backup;
    IF EXISTS (
        SELECT 1 FROM public.migration_20261215_doc_initial_backup backup
        LEFT JOIN public.tb_common_code_item item
          ON item.common_code_item_id = backup.common_code_item_id
        WHERE item.common_code_item_id IS NULL
           OR item.item_nm_abbr IS DISTINCT FROM backup.seeded_abbr
    ) THEN
        RAISE EXCEPTION 'Document initial postcheck failed';
    END IF;
    RAISE NOTICE 'Document initial values updated: %', changed_count;
END
$postcheck$;
COMMIT;
