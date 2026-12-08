-- 20261208_1103 수주 헤더 부가세구분·부가세포함 컬럼 추가
-- 이력 번호 20261208_004 ↔ db/migrations 번호 20261208_1103_* (이력 번호는 날짜 폴더 순번, 마이그레이션 번호는 실행 순번. 적용 순서 1100→1101→1102→1103→1104)
-- 목적: 수주 헤더에 부가세구분(tax_type, 공통코드 SALES_TAX_TYPE의 item_code)과 부가세 포함 여부(vat_included_at, Y/N)를 저장한다.
-- 대상: tb_sales_order_hd (컬럼 2개 추가). 기본값 TAXABLE/N이 기존 계산(과세·10% 미포함)과 같아 기존 수주 금액은 변하지 않는다.
-- 영향 범위: 수주 저장·조회·변경 이력. 기존 행은 기본값으로 채워진다(테이블 재작성 없음, PostgreSQL 11+). 공통코드 그룹은 20261208_1104에서 seed한다.
-- 선행 스크립트: 20261116 (수주 테이블 생성)
-- rollback: db/migrations/20261208_1103_sales_order_add_tax_type_vat_included_rollback.sql
BEGIN;

ALTER TABLE public.tb_sales_order_hd ADD COLUMN IF NOT EXISTS tax_type varchar(20) NOT NULL DEFAULT 'TAXABLE';
ALTER TABLE public.tb_sales_order_hd ADD COLUMN IF NOT EXISTS vat_included_at char(1) NOT NULL DEFAULT 'N';

DO $chk$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.tb_sales_order_hd'::regclass
          AND conname = 'ck_sales_order_hd_vat_included_at'
    ) THEN
        ALTER TABLE public.tb_sales_order_hd
            ADD CONSTRAINT ck_sales_order_hd_vat_included_at CHECK (vat_included_at IN ('Y', 'N'));
    END IF;
END
$chk$;

COMMENT ON COLUMN public.tb_sales_order_hd.tax_type IS '부가세구분 (공통코드 SALES_TAX_TYPE의 item_code: TAXABLE 과세, ZERO_RATED 영세, EXEMPT 면세)';
COMMENT ON COLUMN public.tb_sales_order_hd.vat_included_at IS '부가세 포함 여부 (Y/N). 과세(TAXABLE)에서만 Y 허용은 서비스에서 검증';

COMMIT;
