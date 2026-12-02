-- [롤백] 20261202_007 변경 이력 문서 종류 공통코드(거래처·창고·부서). 이 시드가 넣은 행(item_dc 표식)만 삭제한다.
BEGIN;

DELETE FROM public.tb_common_code_item
WHERE item_dc = 'history-code-seed:20261202-007';

COMMIT;
