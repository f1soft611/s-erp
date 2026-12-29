-- 20261229_1000 롤백: 테넌트 DB 정보 테이블 삭제(등록한 테넌트 DB 목록이 함께 사라진다. 실제 DB는 삭제하지 않는다)
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;
DROP TABLE IF EXISTS public.tb_system_tenant_db;
COMMIT;
