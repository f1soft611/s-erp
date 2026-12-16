-- 20261215_1130 롤백: 거래명세서 발행 구분(issue_source) 제거
-- 주의: 컬럼을 지우면 자동/수동 구분 정보가 사라진다(비고로 재판정 가능).
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public.tb_sales_statement_hd DROP CONSTRAINT IF EXISTS ck_sales_statement_hd_issue_source;
ALTER TABLE public.tb_sales_statement_hd DROP COLUMN IF EXISTS issue_source;
COMMIT;
