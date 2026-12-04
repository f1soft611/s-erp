-- 20261202_002 롤백: tb_material_lot 삭제 및 LOT 순번 카운터 정리
-- 주의: LOT가 이미 입고·재고에서 참조되기 시작했다면 롤백하지 않는다. 행이 있으면 중단한다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF to_regclass('public.tb_material_lot') IS NOT NULL
       AND EXISTS (SELECT 1 FROM public.tb_material_lot) THEN
        RAISE EXCEPTION 'tb_material_lot에 데이터가 있어 롤백을 중단합니다. 백업 후 수동으로 판단하십시오.';
    END IF;
END
$guard$;

DROP TABLE IF EXISTS public.tb_material_lot;
DELETE FROM public.tb_id_sequence WHERE generator_key = 'MATERIAL_LOT';

COMMIT;
