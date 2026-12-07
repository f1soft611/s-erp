-- 20261202_004 롤백: 재고 테이블 이름을 tb_purchase_stock_* 로 되돌린다(RENAME, 데이터 유지).
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $rollback$
DECLARE
    r RECORD;
    v_new TEXT[] := ARRAY['tb_stock_ledger', 'tb_stock_onhand', 'tb_stock_monthly'];
    v_tbl TEXT;
BEGIN
    FOREACH v_tbl IN ARRAY v_new LOOP
        IF to_regclass('public.' || v_tbl) IS NULL THEN
            RAISE EXCEPTION '% 이 없습니다.', v_tbl;
        END IF;
    END LOOP;
    FOR r IN
        SELECT c.conrelid::regclass::text AS tbl, c.conname AS name
        FROM pg_constraint c
        WHERE c.conrelid IN (SELECT ('public.' || t)::regclass FROM unnest(v_new) AS t)
          AND c.contype <> 'n' AND c.conname ~ '^(pk|fk|uq|ck|ix)_stock_'
    LOOP
        EXECUTE format('ALTER TABLE %s RENAME CONSTRAINT %I TO %I', r.tbl, r.name, regexp_replace(r.name, '^(pk|fk|uq|ck|ix)_stock_', '\1_purchase_stock_'));
    END LOOP;
    -- PostgreSQL 18+ NOT NULL 제약(tb_stock_*_not_null). PK 컬럼 이름이 들어간 3건은 컬럼 부분도 되돌린다.
    FOR r IN
        SELECT c.conrelid::regclass::text AS tbl, c.conname AS name
        FROM pg_constraint c
        WHERE c.conrelid IN (SELECT ('public.' || t)::regclass FROM unnest(v_new) AS t)
          AND c.contype = 'n' AND c.conname LIKE 'tb\_stock\_%'
    LOOP
        EXECUTE format('ALTER TABLE %s RENAME CONSTRAINT %I TO %I', r.tbl, r.name,
            regexp_replace(regexp_replace(r.name, '^tb_stock_', 'tb_purchase_stock_'),
                           '_stock_(ledger|onhand|monthly)_id_not_null$', '_purchase_stock_\1_id_not_null'));
    END LOOP;
    FOR r IN
        SELECT i.indexname AS name FROM pg_indexes i
        WHERE i.schemaname = 'public' AND i.tablename = ANY (v_new) AND i.indexname ~ '^(ix|uq)_stock_'
    LOOP
        EXECUTE format('ALTER INDEX public.%I RENAME TO %I', r.name, regexp_replace(r.name, '^(ix|uq)_stock_', '\1_purchase_stock_'));
    END LOOP;
    FOR r IN
        SELECT c.table_name AS tbl, c.column_name AS col FROM information_schema.columns c
        WHERE c.table_schema = 'public' AND c.table_name = ANY (v_new) AND c.column_name IN ('stock_ledger_id', 'stock_onhand_id', 'stock_monthly_id')
    LOOP
        EXECUTE format('ALTER TABLE public.%I RENAME COLUMN %I TO %I', r.tbl, r.col, 'purchase_' || r.col);
    END LOOP;
    ALTER SEQUENCE IF EXISTS public.tb_stock_ledger_stock_ledger_id_seq RENAME TO tb_purchase_stock_ledger_purchase_stock_ledger_id_seq;
    ALTER SEQUENCE IF EXISTS public.tb_stock_onhand_stock_onhand_id_seq RENAME TO tb_purchase_stock_onhand_purchase_stock_onhand_id_seq;
    ALTER SEQUENCE IF EXISTS public.tb_stock_monthly_stock_monthly_id_seq RENAME TO tb_purchase_stock_monthly_purchase_stock_monthly_id_seq;
    FOREACH v_tbl IN ARRAY v_new LOOP
        EXECUTE format('ALTER TABLE public.%I RENAME TO %I', v_tbl, replace(v_tbl, 'tb_stock_', 'tb_purchase_stock_'));
    END LOOP;
END
$rollback$;

COMMIT;
