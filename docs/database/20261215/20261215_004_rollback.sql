-- 20261215_1200 롤백: 접속 이력 login_code 조회 인덱스 제거
-- 주의: 인덱스만 제거하며 데이터는 변하지 않는다. 제거하면 최근 로그인 조회가 다시 느려질 수 있다.
BEGIN;
SET LOCAL lock_timeout = '5s';
DROP INDEX IF EXISTS public.idx_system_access_log_tenant_login;
COMMIT;
