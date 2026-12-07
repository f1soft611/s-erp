-- 2026-12-04 공통코드 그룹 잠금 컬럼 추가
-- 잠긴 그룹('Y')은 서버가 상세코드 추가/삭제/코드·사용여부 변경과 그룹 삭제/코드 변경/비활성화를 거부한다.
BEGIN;

ALTER TABLE public.tb_common_code_group
    ADD COLUMN IF NOT EXISTS code_lock_yn CHAR(1) NOT NULL DEFAULT 'N';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_common_code_group_code_lock'
          AND conrelid = 'public.tb_common_code_group'::regclass
    ) THEN
        ALTER TABLE public.tb_common_code_group
            ADD CONSTRAINT ck_common_code_group_code_lock CHECK (code_lock_yn IN ('Y', 'N'));
    END IF;
END $$;

COMMENT ON COLUMN public.tb_common_code_group.code_lock_yn
    IS '상세코드 잠금 여부(Y/N). Y면 서버가 상세코드·그룹 구조 변경을 거부한다. 화면·API로 변경 불가, 날짜별 SQL로만 변경';

COMMIT;
