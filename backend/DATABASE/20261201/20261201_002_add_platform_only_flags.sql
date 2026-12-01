-- [적용 전] 2026-12-01 시스템 보호 규칙: PLATFORM_ADMIN 전용 표시 컬럼 platform_only_at 추가
-- 근거: docs/spec/20261201/20261201_001_시스템보호규칙_상세사양서.md 6.1절
-- 읽기 전용 MCP 확인(2026-12-01): tb_module, tb_permission, tb_system_policy에 platform_only_at 없음. 대상 DB는 s-erp_central.
-- 기존 system_policy_at 컬럼과 ck_system_policy_system_at/ck_system_policy_builtin 제약은 변경하지 않는다.
-- 기존 행은 모두 'N'이 된다. 재실행해도 안전하다(컬럼·제약 존재 검사).
BEGIN;

ALTER TABLE public.tb_module
    ADD COLUMN IF NOT EXISTS platform_only_at CHAR(1) NOT NULL DEFAULT 'N';
ALTER TABLE public.tb_permission
    ADD COLUMN IF NOT EXISTS platform_only_at CHAR(1) NOT NULL DEFAULT 'N';
ALTER TABLE public.tb_system_policy
    ADD COLUMN IF NOT EXISTS platform_only_at CHAR(1) NOT NULL DEFAULT 'N';

DO $platform_only$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conname = 'ck_module_platform_only_at'
                     AND conrelid = 'public.tb_module'::regclass) THEN
        ALTER TABLE public.tb_module
            ADD CONSTRAINT ck_module_platform_only_at CHECK (platform_only_at IN ('Y', 'N'));
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conname = 'ck_permission_platform_only_at'
                     AND conrelid = 'public.tb_permission'::regclass) THEN
        ALTER TABLE public.tb_permission
            ADD CONSTRAINT ck_permission_platform_only_at CHECK (platform_only_at IN ('Y', 'N'));
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conname = 'ck_system_policy_platform_only_at'
                     AND conrelid = 'public.tb_system_policy'::regclass) THEN
        ALTER TABLE public.tb_system_policy
            ADD CONSTRAINT ck_system_policy_platform_only_at CHECK (platform_only_at IN ('Y', 'N'));
    END IF;
END
$platform_only$;

COMMENT ON COLUMN public.tb_module.platform_only_at IS 'PLATFORM_ADMIN 전용 모듈 여부(Y/N). Y이면 테넌트 관리자는 보기·수정·권한 부여를 할 수 없다';
COMMENT ON COLUMN public.tb_permission.platform_only_at IS 'PLATFORM_ADMIN 전용 권한 코드 여부(Y/N). Y이면 테넌트 관리자는 보기·수정·권한 부여를 할 수 없다';
COMMENT ON COLUMN public.tb_system_policy.platform_only_at IS 'PLATFORM_ADMIN 전용 정책 여부(Y/N). system_policy_at(기본 정책 여부)과 독립이다. Y이면 테넌트 관리자는 조회·수정할 수 없다';

COMMIT;
