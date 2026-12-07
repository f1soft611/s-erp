-- 20261204_003: 기존 수주 라인 line_status 보정. 규칙은 서버 SalesLineStatusRule과 동일해야 한다(규칙 변경 시 두 곳을 함께 수정).
-- 규칙: shipped<=0 -> (활성 계획 상세 있음 ? 출하계획 : 대기) / 0<shipped<order -> 부분출하 /
--       shipped>=order -> (마감수량>=shipped ? 매출마감 : 명세서수량>=shipped ? 명세서발행 : 출하완료)
-- 헤더: 수주등록/출하완료 상태 헤더만, 모든 활성 라인이 출하완료·명세서발행·매출마감이면 출하완료, 아니면 수주등록.
BEGIN;

UPDATE public.tb_sales_order_dt d
SET line_status = calc.new_status
FROM (
    SELECT od.sales_order_detail_id,
           CASE
               WHEN COALESCE(od.shipped_qty, 0) <= 0 THEN
                   CASE WHEN EXISTS (
                       SELECT 1 FROM public.tb_sales_delivery_plan_dt pd
                       JOIN public.tb_sales_delivery_plan_hd ph
                         ON ph.sales_delivery_plan_id = pd.sales_delivery_plan_id AND ph.tenant_id = pd.tenant_id
                       WHERE pd.sales_order_detail_id = od.sales_order_detail_id AND pd.tenant_id = od.tenant_id
                         AND ph.use_at = 'Y') THEN '출하계획' ELSE '대기' END
               WHEN od.shipped_qty < od.order_qty THEN '부분출하'
               WHEN COALESCE(cl.closed_qty, 0) >= od.shipped_qty THEN '매출마감'
               WHEN COALESCE(cl.statement_qty, 0) >= od.shipped_qty THEN '명세서발행'
               ELSE '출하완료'
           END AS new_status
    FROM public.tb_sales_order_dt od
    LEFT JOIN (
        SELECT dd.sales_order_detail_id, dd.tenant_id,
               SUM(CASE WHEN dd.revenue_closed_at IS NOT NULL THEN dd.delivery_qty ELSE 0 END) AS closed_qty,
               SUM(CASE WHEN EXISTS (
                       SELECT 1 FROM public.tb_sales_statement_dt sd
                       JOIN public.tb_sales_statement_hd sh
                         ON sh.sales_statement_id = sd.sales_statement_id AND sh.tenant_id = sd.tenant_id
                       WHERE sd.sales_delivery_detail_id = dd.sales_delivery_detail_id
                         AND sd.tenant_id = dd.tenant_id AND sh.use_at = 'Y') THEN dd.delivery_qty ELSE 0 END) AS statement_qty
        FROM public.tb_sales_delivery_dt dd
        JOIN public.tb_sales_delivery_hd dh
          ON dh.sales_delivery_id = dd.sales_delivery_id AND dh.tenant_id = dd.tenant_id
        WHERE dh.use_at = 'Y' AND dd.sales_order_detail_id IS NOT NULL
        GROUP BY dd.sales_order_detail_id, dd.tenant_id
    ) cl ON cl.sales_order_detail_id = od.sales_order_detail_id AND cl.tenant_id = od.tenant_id
) calc
WHERE d.sales_order_detail_id = calc.sales_order_detail_id
  AND d.line_status IS DISTINCT FROM calc.new_status;

UPDATE public.tb_sales_order_hd h
SET status = CASE WHEN NOT EXISTS (
                      SELECT 1 FROM public.tb_sales_order_dt d
                      WHERE d.sales_order_id = h.sales_order_id AND d.tenant_id = h.tenant_id
                        AND d.line_status NOT IN ('출하완료', '명세서발행', '매출마감'))
                  THEN '출하완료' ELSE '수주등록' END
WHERE h.use_at = 'Y'
  AND h.status IN ('수주등록', '출하완료')
  AND EXISTS (SELECT 1 FROM public.tb_sales_order_dt d WHERE d.sales_order_id = h.sales_order_id AND d.tenant_id = h.tenant_id)
  AND h.status IS DISTINCT FROM CASE WHEN NOT EXISTS (
                      SELECT 1 FROM public.tb_sales_order_dt d
                      WHERE d.sales_order_id = h.sales_order_id AND d.tenant_id = h.tenant_id
                        AND d.line_status NOT IN ('출하완료', '명세서발행', '매출마감'))
                  THEN '출하완료' ELSE '수주등록' END;

COMMIT;
