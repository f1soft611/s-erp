-- 20261204_005 롤백: 거래처 세금계산서이메일 컬럼 제거 (입력된 값은 사라진다)
BEGIN;
ALTER TABLE public.tb_customer_info DROP COLUMN IF EXISTS tax_invoice_email;
COMMIT;
