-- 20261201_001 테스트 거래처 분류 채우기
-- 분류1이 비어 있는 테스트 거래처에 분류1/분류2를 임의로 배정한다(거래처 도움창 분류1 조회 확인용).
-- 선행: 20261130_003 적용(분류 시드). 본사(HQ)는 배정하지 않는다(테넌트당 1곳 규칙).
-- 거래처 ID를 5로 나눈 나머지: 0 → 매출처/국내매출, 1 → 매출처/해외매출, 2 → 매입처/구매, 3 → 매입처/수입, 4 → 매입/매출/국내매출/매입.
-- 이미 분류가 있는 거래처는 건드리지 않는다. updated_by는 숫자 사용자 ID 컬럼이라 표식을 넣지 않고 그대로 둔다.
-- 롤백은 "수정자가 비어 있고 현재 분류가 위 배정값과 같은 행"을 찾는다.
-- 대상 테넌트는 v_tenant 한 곳만 바꾼다. 재실행해도 안전하다(분류가 채워진 행은 다시 건드리지 않는다).
-- 이 스크립트는 작성 시점에 실제 DB에 적용되지 않았다.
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
    v_updated   INTEGER;
BEGIN
    SELECT partner_cls_id INTO v_purchase FROM public.tb_cls_partner
     WHERE tenant_id = v_tenant AND system_code = 'PURCHASE';
    SELECT partner_cls_id INTO v_sales FROM public.tb_cls_partner
     WHERE tenant_id = v_tenant AND system_code = 'SALES';
    SELECT partner_cls_id INTO v_both FROM public.tb_cls_partner
     WHERE tenant_id = v_tenant AND system_code = 'BOTH';
    IF v_purchase IS NULL OR v_sales IS NULL OR v_both IS NULL THEN
        RAISE EXCEPTION '매입처·매출처·매입/매출 분류가 없습니다. 20261130_002·003을 먼저 적용해 주세요.';
    END IF;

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
    IF v_pur_buy IS NULL OR v_pur_imp IS NULL OR v_sal_dom IS NULL OR v_sal_ovs IS NULL OR v_both_dom IS NULL THEN
        RAISE EXCEPTION '분류2(구매·수입·국내매출·해외매출·국내매출/매입)가 없습니다. 20261130_003을 먼저 적용해 주세요.';
    END IF;

    UPDATE public.tb_customer_info
       SET business_kind1 = CASE customer_id % 5
                                WHEN 0 THEN v_sales
                                WHEN 1 THEN v_sales
                                WHEN 2 THEN v_purchase
                                WHEN 3 THEN v_purchase
                                ELSE v_both
                            END,
           business_kind2 = CASE customer_id % 5
                                WHEN 0 THEN v_sal_dom
                                WHEN 1 THEN v_sal_ovs
                                WHEN 2 THEN v_pur_buy
                                WHEN 3 THEN v_pur_imp
                                ELSE v_both_dom
                            END,
           updated_at = CURRENT_TIMESTAMP
     WHERE tenant_id = v_tenant
       AND business_kind1 IS NULL
       AND business_kind2 IS NULL;
    GET DIAGNOSTICS v_updated = ROW_COUNT;
    RAISE NOTICE '분류를 채운 거래처: % 건', v_updated;
END $$;

COMMIT;
