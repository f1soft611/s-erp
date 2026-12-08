-- 20261208_1100 견적 상세 단가 필수 해제
-- 이력 번호 20261208_001 ↔ db/migrations 번호 20261208_1100_* (이력 번호는 날짜 폴더 순번, 마이그레이션 번호는 실행 순번. 적용 순서 1100→1101→1102→1103→1104)
-- 목적: 견적 상세 단가를 선택 입력으로 바꾼다. 단가가 없으면 NULL로 저장하고 견적금액은 0이다.
-- 대상: tb_sales_quotation_dt.unit_price (NOT NULL -> NULL 허용). CHECK(unit_price >= 0)은 유지하며 NULL은 통과한다.
-- 영향 범위: 견적 저장·조회·현황. 기존 행은 모두 값이 있으므로 데이터 변경은 없다. 수주 단가는 변경하지 않는다.
-- 선행 스크립트: 20261116_002 (견적 테이블 생성)
-- rollback: db/migrations/20261208_1100_sales_quotation_unit_price_optional_rollback.sql
BEGIN;

ALTER TABLE public.tb_sales_quotation_dt ALTER COLUMN unit_price DROP NOT NULL;

COMMIT;
