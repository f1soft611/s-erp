-- 20270101_1600 에디터 투표·설문 롤백. 모든 투표·설문과 응답이 사라진다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() NOT IN ('s-erp_central', 's-erp_central_dev') THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

DROP TABLE public.tb_groupware_poll_answer_dt;
DROP TABLE public.tb_groupware_poll_response_hd;
DROP TABLE public.tb_groupware_poll_option_dt;
DROP TABLE public.tb_groupware_poll_question_dt;
DROP TABLE public.tb_groupware_poll_hd;
COMMIT;
