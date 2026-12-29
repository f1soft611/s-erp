-- 20261229_1400 롤백: 진행 정보 컬럼 삭제. 실패 건의 재시도 입력값이 함께 지워진다.
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;
ALTER TABLE public.tb_system_tenant_db
    DROP COLUMN failed_step,
    DROP COLUMN db_created_at,
    DROP COLUMN register_payload;
COMMIT;
