-- 20261130_004 롤백: 거래처 상세주소 컬럼 제거 (입력된 상세주소는 사라진다)
BEGIN;
ALTER TABLE public.tb_customer_info DROP COLUMN IF EXISTS address_detail;
COMMIT;
