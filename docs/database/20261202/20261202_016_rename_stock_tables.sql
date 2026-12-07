-- 20261202_004 재고 3단 테이블 이름에서 모듈 접두어 purchase 제거(구매·생산·영업 공통 재고)
--   tb_purchase_stock_ledger  -> tb_stock_ledger
--   tb_purchase_stock_onhand  -> tb_stock_onhand
--   tb_purchase_stock_monthly -> tb_stock_monthly
-- 컬럼(purchase_stock_*_id), 제약, 인덱스, 시퀀스 이름도 같은 규칙(purchase_stock -> stock)으로 RENAME 한다.
-- 지침: 새 테이블 복사가 아니라 RENAME 하고 변경 전후 건수를 대조한다.
-- 선행: 20261202_003. 재실행 시 이미 바뀌었으면 중단한다.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TEMP TABLE tmp_stock_rename_count (tbl TEXT PRIMARY KEY, cnt BIGINT) ON COMMIT DROP;

DO $rename$
DECLARE
    r RECORD;
    v_old TEXT[] := ARRAY['tb_purchase_stock_ledger', 'tb_purchase_stock_onhand', 'tb_purchase_stock_monthly'];
    v_tbl TEXT;
    v_cnt BIGINT;
BEGIN
    FOREACH v_tbl IN ARRAY v_old LOOP
        IF to_regclass('public.' || v_tbl) IS NULL THEN
            RAISE EXCEPTION '% 이 없습니다. 이미 이름이 바뀌었는지 확인하십시오.', v_tbl;
        END IF;
        IF to_regclass('public.' || replace(v_tbl, 'purchase_stock', 'stock')) IS NOT NULL THEN
            RAISE EXCEPTION '% 이 이미 있습니다.', replace(v_tbl, 'purchase_stock', 'stock');
        END IF;
        EXECUTE format('SELECT count(*) FROM public.%I', v_tbl) INTO v_cnt;
        INSERT INTO tmp_stock_rename_count VALUES (replace(v_tbl, 'purchase_stock', 'stock'), v_cnt);
    END LOOP;

    -- 제약(PK·UNIQUE 제약은 소유 인덱스 이름도 함께 바뀐다).
    -- PostgreSQL 18+는 NOT NULL도 이름 있는 제약(contype 'n', tb_purchase_stock_*_not_null)이라 함께 바꾼다. 이전 버전은 해당 행이 없다.
    FOR r IN
        SELECT c.conrelid::regclass::text AS tbl, c.conname AS name
        FROM pg_constraint c
        WHERE c.conrelid IN (SELECT ('public.' || t)::regclass FROM unnest(v_old) AS t)
          AND c.conname LIKE '%purchase_stock%'
    LOOP
        EXECUTE format('ALTER TABLE %s RENAME CONSTRAINT %I TO %I', r.tbl, r.name, replace(r.name, 'purchase_stock', 'stock'));
    END LOOP;

    -- 제약에 속하지 않은 인덱스
    FOR r IN
        SELECT i.indexname AS name
        FROM pg_indexes i
        WHERE i.schemaname = 'public' AND i.tablename = ANY (v_old) AND i.indexname LIKE '%purchase_stock%'
    LOOP
        EXECUTE format('ALTER INDEX public.%I RENAME TO %I', r.name, replace(r.name, 'purchase_stock', 'stock'));
    END LOOP;

    -- 컬럼(PK 컬럼 purchase_stock_*_id)
    FOR r IN
        SELECT c.table_name AS tbl, c.column_name AS col
        FROM information_schema.columns c
        WHERE c.table_schema = 'public' AND c.table_name = ANY (v_old) AND c.column_name LIKE '%purchase_stock%'
    LOOP
        EXECUTE format('ALTER TABLE public.%I RENAME COLUMN %I TO %I', r.tbl, r.col, replace(r.col, 'purchase_stock', 'stock'));
    END LOOP;

    -- 시퀀스
    FOR r IN
        SELECT s.sequencename AS name FROM pg_sequences s
        WHERE s.schemaname = 'public' AND s.sequencename LIKE 'tb\_purchase\_stock\_%'
    LOOP
        EXECUTE format('ALTER SEQUENCE public.%I RENAME TO %I', r.name, replace(r.name, 'purchase_stock', 'stock'));
    END LOOP;

    -- 테이블
    FOREACH v_tbl IN ARRAY v_old LOOP
        EXECUTE format('ALTER TABLE public.%I RENAME TO %I', v_tbl, replace(v_tbl, 'purchase_stock', 'stock'));
    END LOOP;

    -- 변경 후 건수 대조
    FOR r IN SELECT tbl, cnt FROM tmp_stock_rename_count LOOP
        EXECUTE format('SELECT count(*) FROM public.%I', r.tbl) INTO v_cnt;
        IF v_cnt <> r.cnt THEN
            RAISE EXCEPTION '% 건수 불일치: 변경 전 %, 변경 후 %', r.tbl, r.cnt, v_cnt;
        END IF;
        RAISE NOTICE '% 건수 대조 일치: %', r.tbl, v_cnt;
    END LOOP;

    -- 남은 purchase_stock 이름이 없어야 한다
    IF EXISTS (SELECT 1 FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relname LIKE '%purchase_stock%')
       OR EXISTS (SELECT 1 FROM pg_constraint WHERE conname LIKE '%purchase_stock%')
       OR EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND column_name LIKE '%purchase_stock%') THEN
        RAISE EXCEPTION 'purchase_stock 이름이 남아 있습니다.';
    END IF;
END
$rename$;

COMMENT ON COLUMN public.tb_stock_ledger.stock_ledger_id IS '수불 이력 ID(PK)';
COMMENT ON COLUMN public.tb_stock_onhand.stock_onhand_id IS '현재고 ID(PK)';
COMMENT ON COLUMN public.tb_stock_monthly.stock_monthly_id IS '년월별 재고 ID(PK)';

COMMIT;
