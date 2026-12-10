-- [롤백] 20261209_002 납품 상세 재고 연계. SALES_DELIVERY 수불 이력, 납품 LOT 상세 행, 재고 처리된 납품 상세가 있으면 중단한다.
-- 이유: 컬럼·테이블을 지우면 재고(수불 이력·현재고)가 원천 상세 없이 남고, CHECK를 되돌리면 SALES_DELIVERY 수불 행이 위반된다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '대상 DB가 s-erp_central이 아닙니다: %', current_database();
    END IF;
    IF EXISTS (SELECT 1 FROM public.tb_stock_ledger WHERE io_type = 'SALES_DELIVERY') THEN
        RAISE EXCEPTION 'SALES_DELIVERY 수불 이력이 있어 롤백할 수 없습니다. 납품을 먼저 취소(반대분개)하고 처리 방안을 정하십시오.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.tb_sales_delivery_lot_dt) THEN
        RAISE EXCEPTION '납품 LOT 상세 행이 있어 롤백할 수 없습니다.';
    END IF;
    IF EXISTS (SELECT 1 FROM public.tb_sales_delivery_dt WHERE stock_status <> 'NA' OR warehouse_id IS NOT NULL) THEN
        RAISE EXCEPTION '재고 처리 상태·창고가 기록된 납품 상세가 있어 롤백할 수 없습니다.';
    END IF;
END
$preflight$;

DROP TABLE public.tb_sales_delivery_lot_dt;

DROP INDEX IF EXISTS public.idx_sales_delivery_dt_warehouse;
ALTER TABLE public.tb_sales_delivery_dt
    DROP CONSTRAINT IF EXISTS uq_sales_delivery_dt_stock_ref,
    DROP CONSTRAINT IF EXISTS fk_sales_delivery_dt_warehouse,
    DROP CONSTRAINT IF EXISTS ck_sales_delivery_dt_stock_status,
    DROP COLUMN IF EXISTS stock_processed_by,
    DROP COLUMN IF EXISTS stock_processed_at,
    DROP COLUMN IF EXISTS stock_status,
    DROP COLUMN IF EXISTS warehouse_id;

ALTER TABLE public.tb_stock_ledger DROP CONSTRAINT IF EXISTS ck_stock_ledger_io_type;
ALTER TABLE public.tb_stock_ledger ADD CONSTRAINT ck_stock_ledger_io_type CHECK (io_type IN (
    'OPENING', 'PURCHASE_RECEIPT', 'PURCHASE_OUTBOUND', 'TRANSFER_IN', 'TRANSFER_OUT',
    'ADJUST_IN', 'ADJUST_OUT', 'RETURN_OUT'));

COMMIT;
