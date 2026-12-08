-- psql -X -v ON_ERROR_STOP=1 -v target_tenant_id=<approved-id> -f <this-file>
-- 이력 번호 20261208_005 ↔ db/migrations 번호 20261208_1104_* (이력 번호는 날짜 폴더 순번, 마이그레이션 번호는 실행 순번. 적용 순서 1100→1101→1102→1103→1104)
-- 20261208_1104 롤백: 이 seed가 넣은 항목만 삭제한다.
-- 오너가 추가한 다른 항목은 건드리지 않으며, 그룹은 항목이 하나도 남지 않고 seed가 만든 그룹일 때만 삭제한다.
-- 영세·면세 수주가 있으면 중단한다. 업무 사용 후에는 롤백하지 않는다.
BEGIN;

LOCK TABLE public.tb_common_code_group, public.tb_common_code_item IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE sales_tax_rt_ctx ON COMMIT DROP AS
SELECT :'target_tenant_id'::bigint AS tenant_id;

CREATE TEMP TABLE sales_tax_rt_seed (
    group_code varchar(50),
    item_code varchar(50)
) ON COMMIT DROP;

INSERT INTO sales_tax_rt_seed VALUES
    ('SALES_TAX_TYPE', 'TAXABLE'), ('SALES_TAX_TYPE', 'ZERO_RATED'), ('SALES_TAX_TYPE', 'EXEMPT');

DO $guard$
DECLARE
    v_used bigint;
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'tb_sales_order_hd'
          AND column_name = 'tax_type'
    ) THEN
        EXECUTE 'SELECT count(*) FROM public.tb_sales_order_hd WHERE tenant_id = (SELECT tenant_id FROM pg_temp.sales_tax_rt_ctx) AND tax_type <> ''TAXABLE'''
            INTO v_used;
        IF v_used > 0 THEN
            RAISE EXCEPTION '영세·면세 수주 % 건이 있어 공통코드를 삭제할 수 없습니다.', v_used;
        END IF;
    END IF;
END
$guard$;

DELETE FROM public.tb_common_code_item i
USING public.tb_common_code_group g, sales_tax_rt_seed s
WHERE g.tenant_id = :'target_tenant_id'::bigint
  AND g.group_code = s.group_code
  AND i.group_id = g.common_code_group_id
  AND i.item_code = s.item_code
  AND i.tenant_id = g.tenant_id
  AND i.item_dc = 'sales-tax-type-seed:20261208-1104';

DELETE FROM public.tb_common_code_group g
WHERE g.tenant_id = :'target_tenant_id'::bigint
  AND g.group_code = 'SALES_TAX_TYPE'
  AND g.group_dc = 'sales-tax-type-seed:20261208-1104'
  AND NOT EXISTS (
      SELECT 1 FROM public.tb_common_code_item i WHERE i.group_id = g.common_code_group_id
  );

COMMIT;
