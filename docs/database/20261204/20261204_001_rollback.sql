-- [적용 전] 2026-12-04 공통코드 그룹 잠금 컬럼 롤백
-- 주의: 컬럼을 삭제하므로 잠금 지정 이력이 사라진다. 잠긴 그룹은 롤백 후 일반 그룹이 된다.
BEGIN;

ALTER TABLE public.tb_common_code_group
    DROP CONSTRAINT IF EXISTS ck_common_code_group_code_lock;

ALTER TABLE public.tb_common_code_group
    DROP COLUMN IF EXISTS code_lock_yn;

COMMIT;
