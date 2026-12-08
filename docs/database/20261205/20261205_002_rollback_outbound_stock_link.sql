-- [롤백] 20261205_002 출고 상세 LOT·Location 연결. LOT 연결 행이나 출고 수불 이력이 있으면 중단한다.
-- 이유: 컬럼을 지우면 재고(수불 이력·현재고)가 원천 상세 없이 남고, 분할 행이 있으면 이전 유일 제약을 복원할 수 없다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF EXISTS (SELECT 1 FROM public.tb_purchase_outbound_dt WHERE lot_id IS NOT NULL OR location_code IS NOT NULL) THEN
        RAISE EXCEPTION 'LOT·Location이 연결된 출고 상세가 있어 롤백할 수 없습니다. 출고를 먼저 취소(반대분개)하고 처리 방안을 정하십시오.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.tb_stock_ledger WHERE source_type = 'PURCHASE_OUTBOUND') THEN
        RAISE EXCEPTION '출고 수불 이력이 있어 롤백할 수 없습니다.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.tb_purchase_outbound_dt
               GROUP BY purchase_outbound_id, purchase_outbound_request_detail_id HAVING count(*) > 1) THEN
        RAISE EXCEPTION '같은 출고에 같은 의뢰 상세가 둘 이상 있어 이전 유일 제약을 복원할 수 없습니다.';
    END IF;
END
$preflight$;

DROP INDEX IF EXISTS public.idx_purchase_outbound_dt_lot;
ALTER TABLE public.tb_purchase_outbound_dt DROP CONSTRAINT IF EXISTS uq_purchase_outbound_dt_request_stock;
ALTER TABLE public.tb_purchase_outbound_dt
    ADD CONSTRAINT uq_purchase_outbound_dt_request_detail UNIQUE (purchase_outbound_id, purchase_outbound_request_detail_id);
ALTER TABLE public.tb_purchase_outbound_dt
    DROP CONSTRAINT IF EXISTS fk_purchase_outbound_dt_lot,
    DROP CONSTRAINT IF EXISTS ck_purchase_outbound_dt_lot_location,
    DROP CONSTRAINT IF EXISTS ck_purchase_outbound_dt_location,
    DROP COLUMN IF EXISTS lot_no,
    DROP COLUMN IF EXISTS lot_id,
    DROP COLUMN IF EXISTS location_code;

COMMIT;
