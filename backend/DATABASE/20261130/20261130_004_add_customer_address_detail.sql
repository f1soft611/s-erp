-- 20261130_004 거래처 상세주소(address_detail) 컬럼 추가
-- 우편번호 검색으로 고른 주소 뒤에 동·호수 등 추가 정보를 적는 칸이다(사원 상세주소와 같은 방식).
-- 이 스크립트는 작성 시점에 실제 DB에 적용되지 않았다. 재실행해도 안전하다.
BEGIN;

ALTER TABLE public.tb_customer_info
    ADD COLUMN IF NOT EXISTS address_detail VARCHAR(200);

COMMENT ON COLUMN public.tb_customer_info.address_detail IS '상세주소(우편번호 검색 주소 뒤의 동·호수 등). 회사정보와 연동하지 않는다';

COMMIT;
