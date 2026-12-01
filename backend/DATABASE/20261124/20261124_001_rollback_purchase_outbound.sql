-- 20261124_001 롤백: 구매자재 출고 테이블 4개 삭제
-- 데이터가 한 건이라도 있으면 중단한다(사용자 데이터 보호). 메뉴 롤백(20261124_001_rollback_purchase_outbound_menu.sql)을 먼저 실행한다.
BEGIN;

DO $rollback_purchase_outbound$
BEGIN
    IF EXISTS (SELECT 1 FROM public.tb_purchase_outbound_dt)
       OR EXISTS (SELECT 1 FROM public.tb_purchase_outbound_hd)
       OR EXISTS (SELECT 1 FROM public.tb_purchase_outbound_request_dt)
       OR EXISTS (SELECT 1 FROM public.tb_purchase_outbound_request_hd) THEN
        RAISE EXCEPTION '출고·출고의뢰 데이터가 있어 롤백을 중단합니다.';
    END IF;
END
$rollback_purchase_outbound$;

DROP TABLE public.tb_purchase_outbound_dt;
DROP TABLE public.tb_purchase_outbound_hd;
DROP TABLE public.tb_purchase_outbound_request_dt;
DROP TABLE public.tb_purchase_outbound_request_hd;

COMMIT;
