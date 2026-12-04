-- [롤백] 20261204_003 변경 이력 문서 종류 공통코드(Location). 이 시드가 넣은 행(item_dc 표식)만 삭제한다.
BEGIN;

DELETE FROM public.tb_common_code_item
 WHERE item_dc = 'history-code-seed:20261204-003';

COMMIT;
