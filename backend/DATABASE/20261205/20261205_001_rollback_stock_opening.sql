-- [롤백] 20261205_001 기초재고 테이블. 기초재고 문서나 OPENING 수불 이력이 있으면 중단한다.
-- 이유: 문서 테이블만 지우면 재고(수불 이력·현재고)가 원천 없이 남는다. 먼저 문서를 취소(반대분개)하거나 데이터 처리 방안을 정한다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF to_regclass('public.tb_stock_opening_hd') IS NOT NULL
       AND EXISTS (SELECT 1 FROM public.tb_stock_opening_hd) THEN
        RAISE EXCEPTION '기초재고 문서가 있어 롤백할 수 없습니다. 문서를 먼저 처리하십시오.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.tb_stock_ledger WHERE source_type = 'STOCK_OPENING') THEN
        RAISE EXCEPTION '기초재고 수불 이력이 있어 롤백할 수 없습니다.';
    END IF;
END
$preflight$;

DROP TABLE IF EXISTS public.tb_stock_opening_dt;
DROP TABLE IF EXISTS public.tb_stock_opening_hd;

COMMIT;
