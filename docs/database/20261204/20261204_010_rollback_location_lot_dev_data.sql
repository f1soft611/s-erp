-- [롤백] 20261204_004 개발 DB 시험 데이터(LOT 관리 90/10, 입고 LOT 소급, Location 20개, 품목 기본 위치 80%)
-- s-erp_central_dev 전용. 이 스크립트가 넣은 데이터만 되돌린다(표식: Location remark·LOT created_by = 'seed:20261204-004').
-- 적용 전 품목은 모두 lot_management_at='N'이었다(MCP 확인). 롤백은 전체를 'N'으로 되돌린다.
-- 시험 데이터가 재고 이력(수불·현재고·월재고)에 쓰였으면 중단한다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $preflight$
BEGIN
    IF current_database() <> 's-erp_central_dev' THEN
        RAISE EXCEPTION '개발 DB(s-erp_central_dev) 전용 스크립트입니다. 현재: %', current_database();
    END IF;
    IF EXISTS (SELECT 1 FROM public.tb_stock_ledger s JOIN public.tb_material_lot l
                 ON l.tenant_id = s.tenant_id AND l.lot_id = s.lot_id WHERE l.created_by = 'seed:20261204-004')
       OR EXISTS (SELECT 1 FROM public.tb_stock_ledger s JOIN public.tb_warehouse_location l
                 ON l.tenant_id = s.tenant_id AND l.warehouse_id = s.warehouse_id AND l.location_code = s.location_code
                 WHERE l.remark = 'seed:20261204-004') THEN
        RAISE EXCEPTION '시험 LOT·Location이 재고 이력에 쓰였습니다. 재고 처리 방안을 먼저 정하십시오.';
    END IF;
END
$preflight$;

-- 4) 품목 기본 위치(시험 Location에 지정된 행)
DELETE FROM public.tb_warehouse_location_material m
 USING public.tb_warehouse_location l
 WHERE l.tenant_id = m.tenant_id AND l.warehouse_id = m.warehouse_id AND l.location_code = m.location_code
   AND l.remark = 'seed:20261204-004';

-- 3) 시험 Location(가입고·입고가 참조하면 FK로 중단된다)
DELETE FROM public.tb_warehouse_location WHERE system_at = 'N' AND remark = 'seed:20261204-004';

-- 2) 입고 LOT 소급분
UPDATE public.tb_purchase_receipt_dt d
   SET lot_no = NULL
  FROM public.tb_material_lot l
 WHERE l.tenant_id = d.tenant_id AND l.lot_no = d.lot_no AND l.created_by = 'seed:20261204-004';

DELETE FROM public.tb_id_sequence q
 WHERE q.generator_key = 'MATERIAL_LOT'
   AND NOT EXISTS (SELECT 1 FROM public.tb_material_lot l
                    WHERE l.tenant_id::text = q.scope_key_1
                      AND (l.created_by IS DISTINCT FROM 'seed:20261204-004'));

DELETE FROM public.tb_material_lot WHERE created_by = 'seed:20261204-004';

-- 1) 품목 LOT 관리 원복
UPDATE public.tb_material_info SET lot_management_at = 'N' WHERE lot_management_at <> 'N';

COMMIT;
