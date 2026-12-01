-- 20261130_003 거래처 분류 시드(분류1 7개, 분류2 항목) 등록과 테스트 분류 삭제
-- 선행: 20261130_002 적용, 거래처 000001·000002의 분류를 비우는 UPDATE 실행
--       (UPDATE tb_customer_info SET business_kind1 = NULL, business_kind2 = NULL
--         WHERE tenant_id = 1 AND customer_code IN ('000001', '000002');)
-- 대상 테넌트는 아래 v_tenant 한 곳만 바꾼다. 재실행해도 안전하다(이미 있는 이름은 건너뛰고 시스템 코드·정렬만 맞춘다).
-- 이 스크립트는 작성 시점에 실제 DB에 적용되지 않았다.
BEGIN;

DO $$
DECLARE
    v_tenant   BIGINT := 1;
    v_actor    VARCHAR(10) := 'SYSTEM';
    v_refs     INTEGER;
    v_first    RECORD;
    v_second   RECORD;
    v_first_id BIGINT;
BEGIN
    -- 1) 테스트 분류를 참조하는 거래처가 남아 있으면 중단한다.
    SELECT COUNT(*) INTO v_refs
      FROM public.tb_customer_info c
     WHERE c.tenant_id = v_tenant
       AND (c.business_kind1 IN (SELECT partner_cls_id FROM public.tb_cls_partner
                                  WHERE tenant_id = v_tenant AND partner_cls_nm IN ('테스트1', '테스트1-1', '테스트1-2'))
         OR c.business_kind2 IN (SELECT partner_cls_id FROM public.tb_cls_partner
                                  WHERE tenant_id = v_tenant AND partner_cls_nm IN ('테스트1', '테스트1-1', '테스트1-2')));
    IF v_refs > 0 THEN
        RAISE EXCEPTION '테스트 분류를 쓰는 거래처가 % 건 있습니다. 먼저 거래처 분류를 비워 주세요.', v_refs;
    END IF;

    -- 2) 테스트 분류 삭제(분류2 → 분류1 순서).
    DELETE FROM public.tb_cls_partner
     WHERE tenant_id = v_tenant AND partner_cls_lvl = 2
       AND partner_cls_nm IN ('테스트1-1', '테스트1-2');
    DELETE FROM public.tb_cls_partner
     WHERE tenant_id = v_tenant AND partner_cls_lvl = 1 AND partner_cls_nm = '테스트1';

    -- 3) 분류1
    FOR v_first IN
        SELECT * FROM (VALUES
            ('본사',     'HQ',       10),
            ('지사',     'BRANCH',   20),
            ('매입처',   'PURCHASE', 30),
            ('매출처',   'SALES',    40),
            ('매입/매출', 'BOTH',     50),
            ('은행',     NULL,       60),
            ('기타',     NULL,       70)
        ) AS t(nm, code, seq)
    LOOP
        SELECT partner_cls_id INTO v_first_id
          FROM public.tb_cls_partner
         WHERE tenant_id = v_tenant AND partner_cls_lvl = 1 AND partner_cls_nm = v_first.nm;
        IF v_first_id IS NULL THEN
            INSERT INTO public.tb_cls_partner
                (tenant_id, partner_cls_nm, partner_cls_lvl, upper_partner_cls_id, sort_seq, use_at, system_code, created_by)
            VALUES (v_tenant, v_first.nm, 1, NULL, v_first.seq, 'Y', v_first.code, v_actor);
        ELSE
            UPDATE public.tb_cls_partner
               SET sort_seq = v_first.seq, use_at = 'Y',
                   system_code = COALESCE(v_first.code, system_code),
                   updated_by = v_actor, updated_at = CURRENT_TIMESTAMP
             WHERE partner_cls_id = v_first_id;
        END IF;
    END LOOP;

    -- 4) 분류2
    FOR v_second IN
        SELECT * FROM (VALUES
            ('매입처',   '구매',         10),
            ('매입처',   '수입',         20),
            ('매입처',   '일반관리',     30),
            ('매출처',   '국내매출',     10),
            ('매출처',   '해외매출',     20),
            ('매입/매출', '국내매출/매입', 10),
            ('매입/매출', '해외매출/매입', 20),
            ('매입/매출', '수입구매대행', 30),
            ('은행',     '기업',         10),
            ('은행',     '농협',         20),
            ('은행',     '국민',         30),
            ('은행',     '신한',         40),
            ('은행',     '하나',         50),
            ('은행',     '농협(개인)',   60),
            ('기타',     '차량',         10)
        ) AS t(parent_nm, nm, seq)
    LOOP
        SELECT partner_cls_id INTO v_first_id
          FROM public.tb_cls_partner
         WHERE tenant_id = v_tenant AND partner_cls_lvl = 1 AND partner_cls_nm = v_second.parent_nm;
        IF NOT EXISTS (
            SELECT 1 FROM public.tb_cls_partner
             WHERE tenant_id = v_tenant AND partner_cls_lvl = 2
               AND upper_partner_cls_id = v_first_id AND partner_cls_nm = v_second.nm
        ) THEN
            INSERT INTO public.tb_cls_partner
                (tenant_id, partner_cls_nm, partner_cls_lvl, upper_partner_cls_id, sort_seq, use_at, created_by)
            VALUES (v_tenant, v_second.nm, 2, v_first_id, v_second.seq, 'Y', v_actor);
        ELSE
            UPDATE public.tb_cls_partner
               SET sort_seq = v_second.seq, use_at = 'Y', updated_by = v_actor, updated_at = CURRENT_TIMESTAMP
             WHERE tenant_id = v_tenant AND partner_cls_lvl = 2
               AND upper_partner_cls_id = v_first_id AND partner_cls_nm = v_second.nm;
        END IF;
    END LOOP;
END $$;

COMMIT;
