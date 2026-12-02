-- [적용 전] 2026-12-01 환경설정 메뉴별 권한 전환: tb_menu.platform_only_at 추가, 모듈관리 메뉴를 'Y'로 표시
-- 근거: docs/spec/20261201/20261201_008_환경설정_메뉴권한전환_상세사양서.md 3절
-- 읽기 전용 MCP 확인(2026-12-01): tb_menu에 platform_only_at 컬럼이 없고 모듈관리 메뉴(menu_url='/settings/system/modules')가 있음. 대상 DB는 s-erp_central.
-- 멱등: 컬럼·제약이 이미 있으면 건너뛰고 UPDATE는 같은 결과를 낸다.
BEGIN;

ALTER TABLE public.tb_menu
    ADD COLUMN IF NOT EXISTS platform_only_at CHAR(1) NOT NULL DEFAULT 'N';

DO $chk$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conrelid = 'public.tb_menu'::regclass AND conname = 'ck_menu_platform_only_at') THEN
        ALTER TABLE public.tb_menu
            ADD CONSTRAINT ck_menu_platform_only_at CHECK (platform_only_at IN ('Y', 'N'));
    END IF;
END
$chk$;

UPDATE public.tb_menu
SET platform_only_at = 'Y',
    updated_at = CURRENT_TIMESTAMP
WHERE menu_url = '/settings/system/modules'
  AND platform_only_at <> 'Y';

COMMIT;
