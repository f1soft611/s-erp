-- 20261229_1400 테넌트 DB 생성 진행 정보 컬럼 추가 (중앙 DB, 오너 적용)
-- 목적: 생성 실패 단계, DB를 만든 시각, 재시도용 입력값을 보관한다. 비밀번호는 보관하지 않는다.
-- 대상: tb_system_tenant_db 컬럼 3개. 영향 범위: 테넌트관리 화면. 기존 행 값 변경 없음(NULL).
-- 선행: 20261229_1000. rollback: db/migrations/20261229_1400_add_tenant_db_progress_rollback.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

ALTER TABLE public.tb_system_tenant_db
    ADD COLUMN failed_step      VARCHAR(20),
    ADD COLUMN db_created_at    TIMESTAMP,
    ADD COLUMN register_payload JSONB;
COMMENT ON COLUMN public.tb_system_tenant_db.failed_step IS '생성이 멈춘 단계';
COMMENT ON COLUMN public.tb_system_tenant_db.db_created_at IS '이 등록이 DB를 만든 시각';
COMMENT ON COLUMN public.tb_system_tenant_db.register_payload IS '재시도용 입력값(비밀번호 제외). 성공하면 NULL';

COMMIT;
