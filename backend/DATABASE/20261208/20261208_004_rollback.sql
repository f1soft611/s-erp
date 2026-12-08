-- 20261208_1103 롤백: 수주 헤더 부가세구분·부가세포함 컬럼과 CHECK 제약을 삭제한다.
-- 이력 번호 20261208_004 ↔ db/migrations 번호 20261208_1103_* (이력 번호는 날짜 폴더 순번, 마이그레이션 번호는 실행 순번. 적용 순서 1100→1101→1102→1103→1104)
-- 기본값(TAXABLE/N)과 다른 값이 하나라도 있으면 실수 방지를 위해 중단한다(의도적으로 버리려면 먼저 값을 기본값으로 되돌린다).
-- 업무에서 영세·면세·포함을 사용한 뒤에는 롤백하지 않는다.
BEGIN;

DO $guard$
DECLARE
    v_used bigint;
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'tb_sales_order_hd'
          AND column_name IN ('tax_type', 'vat_included_at')
    ) THEN
        EXECUTE 'SELECT count(*) FROM public.tb_sales_order_hd WHERE tax_type <> ''TAXABLE'' OR vat_included_at <> ''N'''
            INTO v_used;
        IF v_used > 0 THEN
            RAISE EXCEPTION '기본값(과세·미포함)이 아닌 부가세 설정의 수주 % 건이 있어 컬럼을 삭제할 수 없습니다.', v_used;
        END IF;
    END IF;
END
$guard$;

ALTER TABLE public.tb_sales_order_hd DROP CONSTRAINT IF EXISTS ck_sales_order_hd_vat_included_at;
ALTER TABLE public.tb_sales_order_hd DROP COLUMN IF EXISTS tax_type;
ALTER TABLE public.tb_sales_order_hd DROP COLUMN IF EXISTS vat_included_at;

COMMIT;
