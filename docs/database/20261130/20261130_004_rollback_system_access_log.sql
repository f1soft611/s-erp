-- 20261130_004 시스템 접속 이력 테이블 롤백 (유지보수 전용)
-- 이력 행이 하나라도 있으면 데이터를 조용히 삭제하지 않고 중단한다.
BEGIN;

DO $rollback$
DECLARE
    v_cnt BIGINT;
BEGIN
    IF to_regclass('public.tb_system_access_log') IS NULL THEN
        RAISE NOTICE 'tb_system_access_log not found; nothing to roll back.';
        RETURN;
    END IF;

    EXECUTE 'SELECT COUNT(*) FROM public.tb_system_access_log' INTO v_cnt;
    IF v_cnt > 0 THEN
        RAISE EXCEPTION 'tb_system_access_log has % rows. Back up or archive before rollback.', v_cnt;
    END IF;

    DROP TABLE public.tb_system_access_log;
END
$rollback$;

COMMIT;
