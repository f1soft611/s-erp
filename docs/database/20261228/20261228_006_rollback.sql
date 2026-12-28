-- 20261228_1902 휴무 명칭 변경 rollback: 휴무일 → 회사휴일 (중앙 DB, 오너 적용)
-- 대상: tb_common_code_item(WORKDAY_TYPE/COMPANY_HOLIDAY), tb_workdate.work_name. 스키마 변경 없음.
-- 주의: 적용 뒤 직접 "휴무일"로 입력한 이름도 되돌아간다.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $guard$
BEGIN
    IF current_database() <> 's-erp_central' THEN
        RAISE EXCEPTION '중앙 DB 전용 스크립트입니다: %', current_database();
    END IF;
END
$guard$;

UPDATE public.tb_common_code_item i
   SET item_nm = '회사휴일', updated_at = CURRENT_TIMESTAMP
  FROM public.tb_common_code_group g
 WHERE g.common_code_group_id = i.group_id
   AND g.group_code = 'WORKDAY_TYPE'
   AND i.item_code = 'COMPANY_HOLIDAY'
   AND i.item_nm = '휴무일';

UPDATE public.tb_workdate
   SET work_name = '회사휴일', updated_at = CURRENT_TIMESTAMP
 WHERE work_type = 'COMPANY_HOLIDAY'
   AND work_name = '휴무일';

COMMIT;
