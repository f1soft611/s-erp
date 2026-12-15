-- 20261215_1200 접속 이력 login_code 조회 인덱스 추가
-- 목적: 권한관리 사용자 목록의 "최근 로그인"(계정별 마지막 LOGIN_OK 시각) 조회가 login_code로 바로 찾도록 한다.
-- 대상 테이블: tb_system_access_log
-- 영향 범위: 인덱스 1개 추가(데이터 변경 없음). 생성 중 이 테이블 쓰기(로그인·메뉴 진입 기록)가 잠시 대기한다(행 수 수천 건 수준).
-- 선행 스크립트: 없음(tb_system_access_log 존재). 적용 순서는 무관하다(없어도 조회는 동작하고 느릴 뿐이다).
-- 롤백: 20261215_1200_add_access_log_login_code_index_rollback.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $pre$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_indexes
                WHERE schemaname = 'public' AND tablename = 'tb_system_access_log'
                  AND indexname = 'idx_system_access_log_tenant_login') THEN
        RAISE EXCEPTION 'idx_system_access_log_tenant_login가 이미 있습니다. 중단합니다.';
    END IF;
END
$pre$;

CREATE INDEX idx_system_access_log_tenant_login
    ON public.tb_system_access_log (tenant_id, login_code, event_cd, occurred_at DESC);

COMMIT;
