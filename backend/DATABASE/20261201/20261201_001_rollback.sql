-- 20261201_001 롤백: 테스트 거래처 분류 채우기로 배정한 분류를 비운다.
-- 대상: 수정자(updated_by)가 비어 있고, 현재 분류가 채우기 스크립트의 배정값(거래처 ID % 5)과 같은 행.
--       본사(HQ) 분류 행과, 화면에서 수정해 수정자가 생긴 행은 건드리지 않는다.
-- 한계: 채우기와 같은 값이 다른 경로로 들어가 있고 수정자가 비어 있는 행도 함께 비워진다.
-- 대상 테넌트는 v_tenant 한 곳만 바꾼다.
BEGIN;

DO $$
DECLARE
    v_tenant    BIGINT := 1;
    v_purchase  BIGINT;
    v_sales     BIGINT;
    v_both      BIGINT;
    v_pur_buy   BIGINT;
    v_pur_imp   BIGINT;
    v_sal_dom   BIGINT;
    v_sal_ovs   BIGINT;
    v_both_dom  BIGINT;
    v_cleared   INTEGER;
BEGIN
    SELECT partner_cls_id INTO v_purchase FROM public.tb_cls_partner
     WHERE tenant_id = v_tenant AND system_code = 'PURCHASE';
    SELECT partner_cls_id INTO v_sales FROM public.tb_cls_partner
     WHERE tenant_id = v_tenant AND system_code = 'SALES';
    SELECT partner_cls_id INTO v_both FROM public.tb_cls_partner
     WHERE tenant_id = v_tenant AND system_code = 'BOTH';
    SELECT partner_cls_id INTO v_pur_buy FROM public.tb_cls_partner
     WHERE tenant_id = v_tenant AND partner_cls_lvl = 2 AND upper_partner_cls_id = v_purchase AND partner_cls_nm = '구매';
    SELECT partner_cls_id INTO v_pur_imp FROM public.tb_cls_partner
     WHERE tenant_id = v_tenant AND partner_cls_lvl = 2 AND upper_partner_cls_id = v_purchase AND partner_cls_nm = '수입';
    SELECT partner_cls_id INTO v_sal_dom FROM public.tb_cls_partner
     WHERE tenant_id = v_tenant AND partner_cls_lvl = 2 AND upper_partner_cls_id = v_sales AND partner_cls_nm = '국내매출';
    SELECT partner_cls_id INTO v_sal_ovs FROM public.tb_cls_partner
     WHERE tenant_id = v_tenant AND partner_cls_lvl = 2 AND upper_partner_cls_id = v_sales AND partner_cls_nm = '해외매출';
    SELECT partner_cls_id INTO v_both_dom FROM public.tb_cls_partner
     WHERE tenant_id = v_tenant AND partner_cls_lvl = 2 AND upper_partner_cls_id = v_both AND partner_cls_nm = '국내매출/매입';
    IF v_purchase IS NULL OR v_sales IS NULL OR v_both IS NULL
       OR v_pur_buy IS NULL OR v_pur_imp IS NULL OR v_sal_dom IS NULL OR v_sal_ovs IS NULL OR v_both_dom IS NULL THEN
        RAISE EXCEPTION '채우기에 쓴 분류1/분류2를 찾을 수 없어 롤백할 수 없습니다.';
    END IF;

    UPDATE public.tb_customer_info
       SET business_kind1 = NULL,
           business_kind2 = NULL,
           updated_at = CURRENT_TIMESTAMP
     WHERE tenant_id = v_tenant
       AND updated_by IS NULL
       AND (business_kind1, business_kind2) = (
            CASE customer_id % 5
                WHEN 0 THEN v_sales WHEN 1 THEN v_sales WHEN 2 THEN v_purchase WHEN 3 THEN v_purchase ELSE v_both
            END,
            CASE customer_id % 5
                WHEN 0 THEN v_sal_dom WHEN 1 THEN v_sal_ovs WHEN 2 THEN v_pur_buy WHEN 3 THEN v_pur_imp ELSE v_both_dom
            END);
    GET DIAGNOSTICS v_cleared = ROW_COUNT;
    RAISE NOTICE '분류를 비운 거래처: % 건', v_cleared;
END $$;

COMMIT;
