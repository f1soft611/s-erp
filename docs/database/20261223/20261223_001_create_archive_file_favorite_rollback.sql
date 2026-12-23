-- 롤백: 20261223_1000_create_archive_file_favorite.sql (즐겨찾기 데이터는 함께 삭제됨)
BEGIN;
DROP TABLE IF EXISTS public.tb_archive_file_favorite;
COMMIT;
