-- 20261230_1800 Works 차트 설정 테이블 제거 (중앙 DB, 오너 적용)
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

DROP TABLE IF EXISTS public.tb_groupware_works_chart_dt;

COMMIT;
