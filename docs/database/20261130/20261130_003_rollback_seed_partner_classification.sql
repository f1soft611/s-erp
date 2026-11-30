-- 20261130_003 롤백: 시드한 거래처 분류를 삭제한다(삭제한 테스트 분류는 복원하지 않는다).
-- 시드 분류를 쓰는 거래처가 있으면 중단한다. 대상 테넌트는 v_tenant 한 곳만 바꾼다.
BEGIN;

DO $$
DECLARE
    v_tenant BIGINT := 1;
    v_refs   INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_refs
      FROM public.tb_customer_info c
     WHERE c.tenant_id = v_tenant
       AND (c.business_kind1 IN (SELECT partner_cls_id FROM public.tb_cls_partner WHERE tenant_id = v_tenant AND created_by = 'SYSTEM')
         OR c.business_kind2 IN (SELECT partner_cls_id FROM public.tb_cls_partner WHERE tenant_id = v_tenant AND created_by = 'SYSTEM'));
    IF v_refs > 0 THEN
        RAISE EXCEPTION '시드 분류를 쓰는 거래처가 % 건 있습니다. 먼저 거래처 분류를 비워 주세요.', v_refs;
    END IF;

    DELETE FROM public.tb_cls_partner
     WHERE tenant_id = v_tenant AND partner_cls_lvl = 2 AND created_by = 'SYSTEM';
    DELETE FROM public.tb_cls_partner
     WHERE tenant_id = v_tenant AND partner_cls_lvl = 1 AND created_by = 'SYSTEM';
END $$;

COMMIT;
