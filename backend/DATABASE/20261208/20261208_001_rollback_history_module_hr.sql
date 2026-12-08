-- [롤백] 20261208_001 변경 이력 모듈 HR(인사관리) 추가와 사원·부서 연결
-- 자동 롤백은 이 스크립트가 새로 넣은 HR 항목만 지운다(item_dc 표식으로 식별).
-- s-erp_central(운영)처럼 이 스크립트 적용 전부터 HR 항목·연결이 있던 환경에서는
--   1번이 ON CONFLICT로 아무것도 추가하지 않았으므로 여기서도 지울 대상이 없다(안전).
-- EMPLOYEE·DEPARTMENT의 상위 연결(2번)은 자동으로 되돌리지 않는다 — 이 스크립트 적용 전부터 있던 연결(운영)과
--   이 스크립트가 새로 만든 연결(신규 환경)을 구분할 수 없어, 일괄 복원이 다른 작업의 정상 상태를 깰 수 있다.
--   되돌려야 하면 해당 환경에서 직접 확인 후 parent_item_id를 NULL로 바꾼다.
BEGIN;

DO $guard$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.tb_common_code_item i
        WHERE i.item_dc = 'history-module-seed:20261208-001'
          AND EXISTS (
              SELECT 1 FROM public.tb_common_code_item child
              WHERE child.parent_item_id = i.common_code_item_id
          )
    ) THEN
        RAISE EXCEPTION '다른 항목이 이 HR 항목을 상위로 참조 중입니다. 먼저 수동으로 연결을 해제한 뒤 다시 실행하세요.';
    END IF;
END
$guard$;

DELETE FROM public.tb_common_code_item
WHERE item_dc = 'history-module-seed:20261208-001';

COMMIT;
