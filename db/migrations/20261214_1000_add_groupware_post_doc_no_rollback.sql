-- 20261214_1000 롤백: 그룹웨어 글 문서번호(doc_no) 제거
-- 주의: 컬럼을 지우면 부여된 번호가 사라진다. 번호를 이미 화면·이력에 쓰고 있다면 사전 백업이 필요하다.
BEGIN;
SET LOCAL lock_timeout = '5s';
DROP INDEX IF EXISTS public.uq_board_post_doc_no;
DROP INDEX IF EXISTS public.uq_workspace_post_doc_no;
DELETE FROM public.tb_id_sequence
 WHERE generator_key IN ('NOTICE_POST_NO', 'ARCHIVE_POST_NO', 'WORKSPACE_POST_NO');
ALTER TABLE public.tb_board_post DROP COLUMN IF EXISTS doc_no;
ALTER TABLE public.tb_groupware_workspace_post DROP COLUMN IF EXISTS doc_no;
COMMIT;
