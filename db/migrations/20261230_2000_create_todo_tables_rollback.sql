-- 20261230_2000 롤백: 할 일 테이블 삭제 (저장한 할 일이 모두 사라진다)
-- tenant: 불필요 — 롤백
BEGIN;
SET LOCAL lock_timeout = '5s';
DROP TABLE IF EXISTS public.tb_groupware_todo_label_dt;
DROP TABLE IF EXISTS public.tb_groupware_todo_label_hd;
DROP TABLE IF EXISTS public.tb_groupware_todo_hd;
DROP TABLE IF EXISTS public.tb_groupware_todo_list_hd;
COMMIT;
