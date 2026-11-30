-- 20261130_002 롤백: 분류 시스템 코드와 거래처 전화번호2·영업담당자 컬럼 제거 (입력된 값은 사라진다)
BEGIN;
ALTER TABLE public.tb_customer_info DROP CONSTRAINT IF EXISTS fk_tb_customer_info_sales_manager_user;
ALTER TABLE public.tb_customer_info DROP COLUMN IF EXISTS sales_manager_user_id;
ALTER TABLE public.tb_customer_info DROP COLUMN IF EXISTS telephone_no2;
DROP INDEX IF EXISTS public.ux_tb_cls_partner_tenant_system_code;
ALTER TABLE public.tb_cls_partner DROP CONSTRAINT IF EXISTS ck_tb_cls_partner_system_code;
ALTER TABLE public.tb_cls_partner DROP COLUMN IF EXISTS system_code;
COMMIT;
