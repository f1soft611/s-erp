-- 20261202_013 공통코드 상세(tb_common_code_item) 약어 컬럼 추가
-- item_nm_abbr VARCHAR(100) NULL. 상세코드명의 줄임말을 선택적으로 입력한다.
-- 이 스크립트는 작성 시점에 실제 DB에 적용되지 않았다. 재실행해도 안전하다.
BEGIN;

ALTER TABLE public.tb_common_code_item
    ADD COLUMN IF NOT EXISTS item_nm_abbr VARCHAR(100) NULL;

COMMENT ON COLUMN public.tb_common_code_item.item_nm_abbr IS '상세 코드명 약어(선택)';

COMMIT;
