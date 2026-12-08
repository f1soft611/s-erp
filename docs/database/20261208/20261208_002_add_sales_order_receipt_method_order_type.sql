-- 20261208_1101 수주 헤더 접수방법·수주구분 컬럼 추가
-- 이력 번호 20261208_002 ↔ db/migrations 번호 20261208_1101_* (이력 번호는 날짜 폴더 순번, 마이그레이션 번호는 실행 순번. 적용 순서 1100→1101→1102→1103→1104)
-- 목적: 수주 헤더에 접수방법(receipt_method)·수주구분(order_type)을 저장한다. 값은 공통코드 item_code이다.
-- 대상: tb_sales_order_hd (컬럼 2개 추가, varchar(30) NULL). 필수 검증은 서비스에서 하며 기존 수주 행은 NULL로 남는다.
-- 영향 범위: 수주 저장·조회. 데이터 변경 없음. 공통코드 그룹은 20261208_1102에서 seed한다.
-- 선행 스크립트: 20261116 (수주 테이블 생성)
-- rollback: db/migrations/20261208_1101_sales_order_add_receipt_method_order_type_rollback.sql
BEGIN;

ALTER TABLE public.tb_sales_order_hd ADD COLUMN IF NOT EXISTS receipt_method varchar(30) NULL;
ALTER TABLE public.tb_sales_order_hd ADD COLUMN IF NOT EXISTS order_type varchar(30) NULL;

COMMENT ON COLUMN public.tb_sales_order_hd.receipt_method IS '접수방법 (공통코드 SALES_RECEIPT_METHOD의 item_code)';
COMMENT ON COLUMN public.tb_sales_order_hd.order_type IS '수주구분 (공통코드 SALES_ORDER_TYPE의 item_code)';

COMMIT;
