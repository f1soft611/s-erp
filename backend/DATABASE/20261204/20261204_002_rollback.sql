-- 20261204_002 롤백: 수주 라인 진행상태 공통코드(SALES_LINE_STATUS) 시드 제거. 항목 -> 그룹 순. 수주 라인 값은 그대로 남는다.
-- (주의: 20261204_004 작업 중 원본이 덮어써져 change 문서 기준으로 재작성한 파일이다.)
BEGIN;

DELETE FROM public.tb_common_code_item i
USING public.tb_common_code_group g
WHERE i.group_id = g.common_code_group_id
  AND g.group_code = 'SALES_LINE_STATUS';

DELETE FROM public.tb_common_code_group
WHERE group_code = 'SALES_LINE_STATUS';

COMMIT;
