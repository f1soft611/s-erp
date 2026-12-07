-- 20261204_006 롤백: 거래처담당자 테이블 제거 (데이터가 있으면 중단한다)
BEGIN;

DO $guard$
BEGIN
    IF EXISTS (SELECT 1 FROM public.tb_customer_contact LIMIT 1) THEN
        RAISE EXCEPTION 'tb_customer_contact has data; review before dropping.';
    END IF;
END
$guard$;

DROP TABLE IF EXISTS public.tb_customer_contact;

COMMIT;
