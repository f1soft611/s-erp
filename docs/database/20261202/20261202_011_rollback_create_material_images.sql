-- 20261202_011 롤백: 품목 이미지 테이블(tb_material_images) 삭제. 등록된 이미지가 모두 사라진다.
BEGIN;

DROP TABLE IF EXISTS public.tb_material_images;

COMMIT;
