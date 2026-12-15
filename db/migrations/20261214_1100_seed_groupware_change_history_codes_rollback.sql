-- [롤백] 20261214_002 그룹웨어 변경 이력 공통코드. 이 시드가 넣은 행(item_dc 표식)만 삭제한다.
-- 하위(문서 종류)가 상위(모듈)를 참조하므로 하위를 먼저 지우지 않으면 FK 때문에 실패할 수 있어 같은 문장 순서로 삭제한다.
-- 이미 이 코드로 기록된 tb_system_change_history 행은 지우지 않는다(코드가 없으면 이력관리 필터에 표시명이 안 나올 뿐이다).
BEGIN;

DELETE FROM public.tb_common_code_item
 WHERE item_dc = 'history-code-seed:20261214-002'
   AND item_code IN ('APPROVAL_DOCUMENT', 'NOTICE', 'BOARD_ARCHIVE', 'WORKSPACE_POST');

DELETE FROM public.tb_common_code_item
 WHERE item_dc = 'history-code-seed:20261214-002'
   AND item_code = 'GROUPWARE';

COMMIT;
