-- 20261204_003 롤백: 보정 전 업무 DB 값은 전 라인 '대기', 헤더 '수주등록'이었다(읽기 전용 MCP 사전 조회, 2026-12-04).
-- 보정 이후 서버가 정상 갱신한 값까지 되돌리므로, 서버 재계산이 켜진 뒤에는 사용하지 않는다.
BEGIN;
UPDATE public.tb_sales_order_dt SET line_status = '대기' WHERE line_status IN ('출하계획', '부분출하', '출하완료', '명세서발행', '매출마감');
UPDATE public.tb_sales_order_hd SET status = '수주등록' WHERE status = '출하완료';
COMMIT;
