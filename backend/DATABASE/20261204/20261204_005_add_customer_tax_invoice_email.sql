-- 20261204_005 거래처 세금계산서이메일(tax_invoice_email) 컬럼 추가
-- 연락처의 이메일(email_address)과 별도로, 세금계산서 발행 대상 이메일을 따로 적는 칸이다.
-- 이 스크립트는 작성 시점에 실제 DB에 적용되지 않았다. 재실행해도 안전하다.
BEGIN;

ALTER TABLE public.tb_customer_info
    ADD COLUMN IF NOT EXISTS tax_invoice_email VARCHAR(100);

COMMENT ON COLUMN public.tb_customer_info.tax_invoice_email IS '세금계산서이메일. 연락처의 email_address와 별개';

COMMIT;
