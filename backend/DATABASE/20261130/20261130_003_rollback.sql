-- 롤백: 공통 공유·메일 이력 테이블 삭제. 신규 테이블이라 이관 데이터 없음. 이력이 있으면 중단한다(필요 시 백업 후 수동 삭제).
BEGIN;
DO $g$ BEGIN
  IF EXISTS (SELECT 1 FROM public.tb_common_mail_log) OR EXISTS (SELECT 1 FROM public.tb_common_share_link) THEN
    RAISE EXCEPTION 'Share/mail history exists; back up and review before rollback.';
  END IF;
END $g$;
DROP TABLE public.tb_common_mail_log;
DROP TABLE public.tb_common_share_access_log;
DROP TABLE public.tb_common_share_link;
COMMIT;
