-- 자동 롤백 금지: 이 스크립트는 연결(UPDATE)만 했고 새 행을 추가하지 않았다.
-- 적용 전부터 있던 연결(운영)과 이 스크립트가 새로 만든 연결(신규 환경)을 구분할 수 없어
-- 일괄로 되돌리면 이미 정상인 상태를 깰 수 있다.
-- 되돌려야 하면 해당 환경에서 직접 확인한 뒤 CUSTOMER·WAREHOUSE의 parent_item_id를 수동으로 NULL로 바꾼다.
DO $guard$
BEGIN
    RAISE EXCEPTION 'Manual rollback required: verify CUSTOMER/WAREHOUSE parent_item_id by environment before resetting.';
END
$guard$;
