-- 20261130_002 거래처 분류 시스템 코드와 거래처 항목(전화번호2, 영업담당자) 추가
-- 분류1 중 본사·지사·매입처·매출처·매입/매출은 이름이 아니라 시스템 코드로 식별한다.
-- 이 스크립트는 작성 시점에 실제 DB에 적용되지 않았다. 재실행해도 안전하다.
BEGIN;

ALTER TABLE public.tb_cls_partner
    ADD COLUMN IF NOT EXISTS system_code VARCHAR(20);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_tb_cls_partner_system_code') THEN
        ALTER TABLE public.tb_cls_partner
            ADD CONSTRAINT ck_tb_cls_partner_system_code CHECK (
                system_code IS NULL
                OR (partner_cls_lvl = 1 AND system_code IN ('HQ', 'BRANCH', 'PURCHASE', 'SALES', 'BOTH'))
            );
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS ux_tb_cls_partner_tenant_system_code
    ON public.tb_cls_partner (tenant_id, system_code)
    WHERE system_code IS NOT NULL;

COMMENT ON COLUMN public.tb_cls_partner.system_code IS
    '시스템 분류 코드(HQ=본사, BRANCH=지사, PURCHASE=매입처, SALES=매출처, BOTH=매입/매출). 분류1에만 지정하며 이름 변경·미사용 전환 불가';

ALTER TABLE public.tb_customer_info
    ADD COLUMN IF NOT EXISTS telephone_no2 VARCHAR(50),
    ADD COLUMN IF NOT EXISTS sales_manager_user_id BIGINT;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_tb_customer_info_sales_manager_user') THEN
        ALTER TABLE public.tb_customer_info
            ADD CONSTRAINT fk_tb_customer_info_sales_manager_user
            FOREIGN KEY (sales_manager_user_id) REFERENCES public.tb_user (user_id);
    END IF;
END $$;

COMMENT ON COLUMN public.tb_customer_info.telephone_no2 IS '전화번호2';
COMMENT ON COLUMN public.tb_customer_info.sales_manager_user_id IS '영업담당자 사원(tb_user.user_id). 퇴사해도 값은 유지';

COMMIT;
