-- [롤백] 20261205_003 개발 DB 재고 보정(기초재고 '입고 이력 보정'). 보정 문서에서 생긴 수불 이력·현재고·문서를 제거한다.
-- 중단 조건: 보정 LOT의 현재고가 보정 수량보다 적으면(이미 출고됨) 중단한다.
-- 주의: tb_id_sequence(STOCK_OPENING_NO)의 발급 값은 되돌리지 않는다(번호 재사용 방지, 영향 없음).
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $rb$
DECLARE
    v_ids BIGINT[];
BEGIN
    IF current_database() <> 's-erp_central_dev' THEN
        RAISE EXCEPTION '개발 DB(s-erp_central_dev) 전용 스크립트입니다. 현재: %', current_database();
    END IF;
    SELECT array_agg(stock_opening_id) INTO v_ids
    FROM public.tb_stock_opening_hd WHERE remark = '입고 이력 보정(재고 연결 이전 입고분)';
    IF v_ids IS NULL THEN
        RAISE NOTICE '보정 문서가 없어 롤백할 내용이 없습니다.';
        RETURN;
    END IF;
    IF EXISTS (
        SELECT 1 FROM public.tb_stock_opening_dt d
        LEFT JOIN public.tb_stock_onhand o ON o.tenant_id = d.tenant_id AND o.warehouse_id = d.warehouse_id
             AND o.location_code = d.location_code AND o.material_id = d.material_id AND o.lot_id = d.lot_id
        WHERE d.stock_opening_id = ANY (v_ids) AND COALESCE(o.stock_qty, 0) < d.opening_qty
    ) THEN
        RAISE EXCEPTION '보정 수량보다 현재고가 적은 LOT가 있어 롤백할 수 없습니다(이미 출고됨).';
    END IF;
    IF EXISTS (SELECT 1 FROM public.tb_stock_ledger s
               WHERE s.source_type = 'STOCK_OPENING' AND s.source_id = ANY (v_ids) AND s.reverse_ledger_id IS NOT NULL) THEN
        RAISE EXCEPTION '보정 문서에 반대분개 이력이 있어 롤백할 수 없습니다.';
    END IF;

    UPDATE public.tb_stock_onhand o
    SET stock_qty = o.stock_qty - d.opening_qty, updated_by = 'SYSTEM', updated_at = CURRENT_TIMESTAMP
    FROM public.tb_stock_opening_dt d
    WHERE d.stock_opening_id = ANY (v_ids) AND o.tenant_id = d.tenant_id AND o.warehouse_id = d.warehouse_id
      AND o.location_code = d.location_code AND o.material_id = d.material_id AND o.lot_id = d.lot_id;
    DELETE FROM public.tb_stock_onhand WHERE stock_qty = 0
      AND (tenant_id, warehouse_id, location_code, material_id, lot_id) IN (
          SELECT tenant_id, warehouse_id, location_code, material_id, lot_id FROM public.tb_stock_opening_dt WHERE stock_opening_id = ANY (v_ids));
    DELETE FROM public.tb_stock_ledger WHERE source_type = 'STOCK_OPENING' AND source_id = ANY (v_ids);
    DELETE FROM public.tb_stock_opening_dt WHERE stock_opening_id = ANY (v_ids);
    DELETE FROM public.tb_stock_opening_hd WHERE stock_opening_id = ANY (v_ids);
END
$rb$;

COMMIT;
