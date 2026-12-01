-- [적용 전] 2026-12-01 시스템 보호 규칙: PLATFORM_ADMIN 역할 중복 방지 유일 부분 인덱스
-- 근거: docs/spec/20261201/20261201_001_시스템보호규칙_상세사양서.md 7절
-- 읽기 전용 MCP 확인(2026-12-01): tb_role의 PLATFORM_ADMIN 행은 1건. 대상 DB는 s-erp_central.
-- PLATFORM_ADMIN 역할은 전체 DB에서 1건만 허용한다. 2건 이상이면 중단한다(데이터는 수정하지 않는다).
BEGIN;

DO $guard$
DECLARE
    v_cnt BIGINT;
BEGIN
    SELECT COUNT(*) INTO v_cnt FROM public.tb_role WHERE role_code = 'PLATFORM_ADMIN';
    IF v_cnt > 1 THEN
        RAISE EXCEPTION 'PLATFORM_ADMIN 역할이 % 건 있어 유일 인덱스를 만들 수 없습니다. 중복 역할을 정리한 뒤 다시 실행하세요.', v_cnt;
    END IF;
END
$guard$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_role_platform_admin
    ON public.tb_role (role_code)
    WHERE role_code = 'PLATFORM_ADMIN';

COMMENT ON INDEX public.uq_role_platform_admin IS 'PLATFORM_ADMIN 역할은 전체 DB에서 1건만 허용하는 유일 부분 인덱스';

COMMIT;
