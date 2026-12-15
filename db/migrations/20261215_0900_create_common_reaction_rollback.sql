-- 20261215_0900 롤백: tb_common_reaction 제거
-- 주의: 저장된 좋아요·북마크가 모두 사라진다. 사용 중이면 사전 백업이 필요하다.
BEGIN;
SET LOCAL lock_timeout = '5s';
DROP TABLE IF EXISTS public.tb_common_reaction;
COMMIT;
