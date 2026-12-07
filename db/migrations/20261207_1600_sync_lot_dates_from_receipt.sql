-- 20261207_005 입고 상세의 제조일·소비기한을 관리품목 LOT에 맞춤(데이터 보정)
-- 원인: 입고 저장 때 입력한 소비기한이 LOT로 전달되지 않았고(제조일만 전달, 소비기한은 품목 규칙 계산값), 입고 수정 때도 LOT에 반영되지 않았다.
-- 대상: tb_material_lot 중 LOT 관리품목(lot_management_at='Y')이면서 입고 상세(tb_purchase_receipt_dt)의 제조일·소비기한과 다른 행.
--   2026-12-07 읽기 전용 MCP 확인: 2행(lot_id 62, 63). 미관리 품목의 공유 고정 LOT(X+품목코드)는 대상이 아니다.
-- 영향 범위: 위 LOT의 manufacture_dt, expire_dt(입고 상세 값으로). 수량·재고·수불 이력은 변하지 않는다.
-- rollback: 불가(이전 값이 NULL 또는 계산값이었고 별도 보관하지 않음). 보정 대상은 모두 입력값이 상세에 남아 있어 재현 가능하다.
BEGIN;

DO $preflight$
DECLARE
    v_cnt INTEGER;
BEGIN
    IF current_database() <> 's-erp_central_dev' THEN
        RAISE EXCEPTION '개발 DB가 아닙니다: %', current_database();
    END IF;
    SELECT count(*) INTO v_cnt
      FROM public.tb_purchase_receipt_dt d
      JOIN public.tb_material_lot l ON l.tenant_id = d.tenant_id AND l.lot_no = d.lot_no
      JOIN public.tb_material_info m ON m.material_id = l.material_id AND m.tenant_id = l.tenant_id
     WHERE m.lot_management_at = 'Y'
       AND (l.manufacture_dt IS DISTINCT FROM d.manufacture_dt OR l.expire_dt IS DISTINCT FROM d.expire_dt);
    IF v_cnt > 50 THEN
        RAISE EXCEPTION '보정 대상이 예상(2행)보다 많습니다: % 행. 확인하십시오.', v_cnt;
    END IF;
END
$preflight$;

UPDATE public.tb_material_lot l
   SET manufacture_dt = d.manufacture_dt,
       expire_dt = d.expire_dt,
       updated_by = 'migration',
       updated_at = CURRENT_TIMESTAMP
  FROM public.tb_purchase_receipt_dt d, public.tb_material_info m
 WHERE l.tenant_id = d.tenant_id AND l.lot_no = d.lot_no
   AND m.material_id = l.material_id AND m.tenant_id = l.tenant_id
   AND m.lot_management_at = 'Y'
   AND (l.manufacture_dt IS DISTINCT FROM d.manufacture_dt OR l.expire_dt IS DISTINCT FROM d.expire_dt);

COMMIT;

-- 확인(읽기 전용): 위 SELECT(차이 행)가 0행이어야 한다.
