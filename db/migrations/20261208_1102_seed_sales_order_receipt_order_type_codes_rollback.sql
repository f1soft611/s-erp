-- 20261208_1102 롤백 (개발 DB 실행용 사본, 테넌트 1). 이 seed가 넣은 항목만 삭제한다.
-- 오너가 추가한 다른 항목은 건드리지 않으며, 그룹은 항목이 하나도 남지 않고 seed가 만든 그룹일 때만 삭제한다.
-- 수주 헤더가 해당 코드를 사용 중이면 중단한다. 업무 사용 후에는 롤백하지 않는다.
BEGIN;

LOCK TABLE public.tb_common_code_group, public.tb_common_code_item IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE sales_order_rt_seed (
    group_code varchar(50),
    item_code varchar(50)
) ON COMMIT DROP;

INSERT INTO sales_order_rt_seed VALUES
    ('SALES_RECEIPT_METHOD', 'EMAIL'), ('SALES_RECEIPT_METHOD', 'FAX'), ('SALES_RECEIPT_METHOD', 'PHONE'),
    ('SALES_RECEIPT_METHOD', 'VISIT'), ('SALES_RECEIPT_METHOD', 'PO_DOC'), ('SALES_RECEIPT_METHOD', 'ETC'),
    ('SALES_ORDER_TYPE', 'NORMAL'), ('SALES_ORDER_TYPE', 'SAMPLE'), ('SALES_ORDER_TYPE', 'TRIAL'),
    ('SALES_ORDER_TYPE', 'STOCK'), ('SALES_ORDER_TYPE', 'ETC');

DO $guard$
DECLARE
    v_used bigint;
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'tb_sales_order_hd'
          AND column_name IN ('receipt_method', 'order_type')
    ) THEN
        EXECUTE 'SELECT count(*) FROM public.tb_sales_order_hd WHERE tenant_id = 1 AND (receipt_method IS NOT NULL OR order_type IS NOT NULL)'
            INTO v_used;
        IF v_used > 0 THEN
            RAISE EXCEPTION '접수방법/수주구분이 입력된 수주 % 건이 있어 공통코드를 삭제할 수 없습니다.', v_used;
        END IF;
    END IF;
END
$guard$;

DELETE FROM public.tb_common_code_item i
USING public.tb_common_code_group g, sales_order_rt_seed s
WHERE g.tenant_id = '1'::bigint
  AND g.group_code = s.group_code
  AND i.group_id = g.common_code_group_id
  AND i.item_code = s.item_code
  AND i.tenant_id = g.tenant_id
  AND i.item_dc = 'sales-order-code-seed:20261208-1102';

DELETE FROM public.tb_common_code_group g
WHERE g.tenant_id = '1'::bigint
  AND g.group_code IN ('SALES_RECEIPT_METHOD', 'SALES_ORDER_TYPE')
  AND g.group_dc = 'sales-order-code-seed:20261208-1102'
  AND NOT EXISTS (
      SELECT 1 FROM public.tb_common_code_item i WHERE i.group_id = g.common_code_group_id
  );

COMMIT;
