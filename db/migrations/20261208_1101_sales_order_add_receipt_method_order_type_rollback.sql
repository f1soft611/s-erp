-- 20261208_1101 롤백: 접수방법·수주구분 컬럼을 삭제한다.
-- 컬럼에 저장된 값은 함께 사라진다. 업무에서 사용한 뒤에는 롤백하지 않는다.
-- 값이 하나라도 있으면 실수 방지를 위해 중단한다(의도적으로 버리려면 먼저 값을 비운다).
BEGIN;

DO $guard$
DECLARE
    v_used bigint;
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'tb_sales_order_hd'
          AND column_name IN ('receipt_method', 'order_type')
    ) THEN
        EXECUTE 'SELECT count(*) FROM public.tb_sales_order_hd WHERE receipt_method IS NOT NULL OR order_type IS NOT NULL'
            INTO v_used;
        IF v_used > 0 THEN
            RAISE EXCEPTION '접수방법/수주구분 값이 입력된 수주 % 건이 있어 컬럼을 삭제할 수 없습니다.', v_used;
        END IF;
    END IF;
END
$guard$;

ALTER TABLE public.tb_sales_order_hd DROP COLUMN IF EXISTS receipt_method;
ALTER TABLE public.tb_sales_order_hd DROP COLUMN IF EXISTS order_type;

COMMIT;
