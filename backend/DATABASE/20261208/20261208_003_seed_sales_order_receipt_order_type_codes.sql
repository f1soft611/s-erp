-- psql -X -v ON_ERROR_STOP=1 -v target_tenant_id=<approved-id> -f <this-file>
-- 이력 번호 20261208_003 ↔ db/migrations 번호 20261208_1102_* (이력 번호는 날짜 폴더 순번, 마이그레이션 번호는 실행 순번. 적용 순서 1100→1101→1102→1103→1104)
-- 그룹: SALES_RECEIPT_METHOD(접수방법, sort 290), SALES_ORDER_TYPE(수주구분, sort 300). 항목은 멱등 추가(ON CONFLICT DO NOTHING)이며 기존 값을 갱신하지 않는다.
-- 코드 값은 오너 확인 전 제안값이다. 오너가 이후 항목을 추가해도 이 seed와 롤백은 자기가 넣은 항목만 다룬다.
\set ON_ERROR_STOP on
\encoding UTF8
BEGIN;

LOCK TABLE public.tb_tenant IN SHARE MODE;
LOCK TABLE public.tb_common_code_group, public.tb_common_code_item IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE sales_order_rt_context ON COMMIT DROP AS
SELECT tenant_id
FROM public.tb_tenant
WHERE tenant_id = :'target_tenant_id'::bigint
  AND use_at = 'Y';

CREATE TEMP TABLE sales_order_rt_seed (
    group_code varchar(50),
    group_nm varchar(200),
    group_sort integer,
    item_code varchar(50),
    item_nm varchar(200),
    item_sort integer
) ON COMMIT DROP;

INSERT INTO sales_order_rt_seed VALUES
    ('SALES_RECEIPT_METHOD', '접수방법', 290, 'EMAIL', '이메일', 10),
    ('SALES_RECEIPT_METHOD', '접수방법', 290, 'FAX', '팩스', 20),
    ('SALES_RECEIPT_METHOD', '접수방법', 290, 'PHONE', '전화', 30),
    ('SALES_RECEIPT_METHOD', '접수방법', 290, 'VISIT', '방문', 40),
    ('SALES_RECEIPT_METHOD', '접수방법', 290, 'PO_DOC', '발주서', 50),
    ('SALES_RECEIPT_METHOD', '접수방법', 290, 'ETC', '기타', 60),
    ('SALES_ORDER_TYPE', '수주구분', 300, 'NORMAL', '일반', 10),
    ('SALES_ORDER_TYPE', '수주구분', 300, 'SAMPLE', '샘플', 20),
    ('SALES_ORDER_TYPE', '수주구분', 300, 'TRIAL', '시생산', 30),
    ('SALES_ORDER_TYPE', '수주구분', 300, 'STOCK', '재고생산', 40),
    ('SALES_ORDER_TYPE', '수주구분', 300, 'ETC', '기타', 50);

DO $guard$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM sales_order_rt_context) THEN
        RAISE EXCEPTION 'Target tenant does not exist or is inactive.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.tb_common_code_group g
        JOIN sales_order_rt_context c ON c.tenant_id = g.tenant_id
        WHERE g.group_code IN (SELECT DISTINCT group_code FROM sales_order_rt_seed)
          AND (g.use_at <> 'Y' OR g.parent_group_id IS NOT NULL)
    ) THEN
        RAISE EXCEPTION 'Existing SALES_RECEIPT_METHOD/SALES_ORDER_TYPE group must be active and have no parent.';
    END IF;
END
$guard$;

INSERT INTO public.tb_common_code_group (
    tenant_id, group_code, group_nm, group_dc, sort_order, use_at
)
SELECT DISTINCT c.tenant_id, s.group_code, s.group_nm,
    'sales-order-code-seed:20261208-1102', s.group_sort, 'Y'
FROM sales_order_rt_context c
CROSS JOIN sales_order_rt_seed s
ON CONFLICT (tenant_id, group_code) DO NOTHING;

DO $guard$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM sales_order_rt_seed s
        JOIN sales_order_rt_context c ON TRUE
        JOIN public.tb_common_code_group g
          ON g.tenant_id = c.tenant_id AND g.group_code = s.group_code
        JOIN public.tb_common_code_item i
          ON i.group_id = g.common_code_group_id AND i.item_code = s.item_code
        WHERE i.tenant_id <> g.tenant_id
           OR i.item_nm IS DISTINCT FROM s.item_nm
           OR i.use_at <> 'Y'
    ) THEN
        RAISE EXCEPTION 'Existing SALES_RECEIPT_METHOD/SALES_ORDER_TYPE items conflict with required seed.';
    END IF;
END
$guard$;

INSERT INTO public.tb_common_code_item (
    tenant_id, group_id, item_code, item_nm, item_dc, sort_order, use_at
)
SELECT c.tenant_id, g.common_code_group_id, s.item_code, s.item_nm,
    'sales-order-code-seed:20261208-1102', s.item_sort, 'Y'
FROM sales_order_rt_context c
JOIN public.tb_common_code_group g ON g.tenant_id = c.tenant_id
JOIN sales_order_rt_seed s ON s.group_code = g.group_code
ON CONFLICT (group_id, item_code) DO NOTHING;

COMMIT;
