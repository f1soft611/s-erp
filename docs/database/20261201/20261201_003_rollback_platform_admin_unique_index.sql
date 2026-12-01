-- [롤백] 20261201_003 uq_role_platform_admin 인덱스 제거(데이터 변경 없음)
BEGIN;

DROP INDEX IF EXISTS public.uq_role_platform_admin;

COMMIT;
