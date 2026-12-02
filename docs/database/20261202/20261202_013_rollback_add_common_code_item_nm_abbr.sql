-- 20261202_013 롤백: 공통코드 상세 약어(item_nm_abbr) 컬럼 제거
BEGIN;

ALTER TABLE public.tb_common_code_item DROP COLUMN IF EXISTS item_nm_abbr;

COMMIT;
