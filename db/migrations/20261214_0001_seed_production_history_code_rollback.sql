-- [롤백] 20261214_0001 변경 이력 공통코드(생산 모듈·포장계획/배합계획). 이 시드가 넣은 행(item_dc 표식)만 삭제한다.
-- 자식(문서종류)을 먼저 지우고 부모(모듈)를 지운다(parent_item_id 자기참조 FK 순서 보호).
BEGIN;

DELETE FROM public.tb_common_code_item
 WHERE item_dc = 'history-code-seed:20261214-0001'
   AND item_code IN ('PRODUCTION_PACKAGE', 'PRODUCTION_BATCH');

DELETE FROM public.tb_common_code_item
 WHERE item_dc = 'history-code-seed:20261214-0001'
   AND item_code = 'PRODUCTION';

COMMIT;
