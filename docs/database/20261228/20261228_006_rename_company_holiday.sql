-- 20261228_1902 휴무 명칭 변경: 회사휴일 → 휴무일 (중앙 DB, 오너 적용)
-- 대상: tb_common_code_item(WORKDAY_TYPE/COMPANY_HOLIDAY), tb_workdate.work_name. 스키마 변경 없음.
-- 선행: 20261228_1901. 직접 다른 이름으로 바꾼 값은 건드리지 않는다. 재실행해도 안전하다.
-- rollback: db/migrations/20261228_1902_rename_company_holiday_rollback.sql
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
   SET item_nm = '휴무일', updated_at = CURRENT_TIMESTAMP
  FROM public.tb_common_code_group g
 WHERE g.common_code_group_id = i.group_id
   AND g.group_code = 'WORKDAY_TYPE'
   AND i.item_code = 'COMPANY_HOLIDAY'
   AND i.item_nm = '회사휴일';

UPDATE public.tb_workdate
   SET work_name = '휴무일', updated_at = CURRENT_TIMESTAMP
 WHERE work_type = 'COMPANY_HOLIDAY'
   AND work_name = '회사휴일';

COMMIT;
