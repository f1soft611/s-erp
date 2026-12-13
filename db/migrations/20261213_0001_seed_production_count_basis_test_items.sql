-- 20261213_0001 생산지시 "개수(COUNT)" 기준 테스트용 품목 2건 추가
-- 목적: tb_production_batch_dt 배합기준 다변화(20261211_0002) 수동검증용. 기존 데이터는
--   판(PLATE) 기준 = [E2E] 테스트 베이스(000149)/바 50g·100g(000155/156, 판당수량 있음),
--   중량(WEIGHT) 기준 = [가상] 다크70 초콜릿 베이스(000131) 등으로 이미 커버됨.
--   개수(COUNT) 기준(품군 단위가 PLATE/KG/G가 아니고 판당수량도 없는 경우)만 데이터가 없어 추가한다.
-- 근거: docs/spec/20261211/20261211_001_생산지시등록_재설계_상세사양서.md 2.1(배합기준 판정규칙)
-- 영향 범위: tb_material_info 2행 추가(품군 1 + 자식 1). 다른 테이블 변경 없음. 재고·거래문서 없음.
-- 패턴: 기존 [E2E] 테스트 베이스(000149/155/156)와 동일한 구조(parent_at/parent_material_id/
--   material_type_code 등)를 그대로 따르되 unit만 EA로 바꿔 개수 기준이 되도록 한다.
-- 재실행해도 안전하다(이름이 이미 있으면 아무것도 하지 않고 종료).
-- 선행 스크립트: 없음(단, tenant_id=1에 활성 사용자 1명 이상 필요).
-- 롤백: 20261213_0001_seed_production_count_basis_test_items_rollback.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $insert$
DECLARE
    actor_id bigint;
    first_code bigint;
    base_code text;
    child_code text;
    base_id bigint;
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.tb_material_info
         WHERE tenant_id = 1
           AND material_name IN ('[E2E] 테스트 개수베이스', '[E2E] 테스트 개수 품목')
    ) THEN
        RETURN;
    END IF;

    SELECT min(user_id) INTO actor_id FROM public.tb_user WHERE tenant_id = 1 AND use_at = 'Y';
    IF actor_id IS NULL THEN
        RAISE EXCEPTION 'tenant_id=1에 활성 사용자가 없습니다.';
    END IF;

    SELECT greatest(next_id, 1, (SELECT coalesce(max(material_code::bigint), 0) + 1
        FROM public.tb_material_info WHERE material_code ~ '^[0-9]{1,6}$'))
    INTO first_code FROM public.ids WHERE table_name = 'tb_material_info' FOR UPDATE;
    IF first_code + 1 > 999999 THEN
        RAISE EXCEPTION '6자리 품목코드 범위를 초과했습니다.';
    END IF;
    base_code := lpad(first_code::text, 6, '0');
    child_code := lpad((first_code + 1)::text, 6, '0');
    UPDATE public.ids SET next_id = first_code + 2, updated_at = CURRENT_TIMESTAMP
     WHERE table_name = 'tb_material_info';

    -- 품군(상위품목): 단위 EA, 판당수량·중량 없음 → resolveBasis가 COUNT로 판정한다.
    INSERT INTO public.tb_material_info(
        tenant_id, material_code, material_name, unit, material_type_code,
        parent_at, parent_material_id, expiryed_status, lot_management_at, inspect_type,
        use_at, etc, created_by, created_at)
    VALUES (1, base_code, '[E2E] 테스트 개수베이스', 'EA', 'SEMI',
        'Y', NULL, 'NONE', 'N', 'N',
        'Y', '', actor_id::text, CURRENT_TIMESTAMP)
    RETURNING material_id INTO base_id;

    -- 자식 품목: 단위 EA, 상위품목 = 위 품군, 판당수량·중량 모두 비움.
    INSERT INTO public.tb_material_info(
        tenant_id, material_code, material_name, unit, material_type_code,
        parent_at, parent_material_id, expiryed_status, lot_management_at, inspect_type,
        use_at, etc, created_by, created_at)
    VALUES (1, child_code, '[E2E] 테스트 개수 품목', 'EA', 'PRODUCT',
        'N', base_id, 'NONE', 'N', 'N',
        'Y', '', actor_id::text, CURRENT_TIMESTAMP);
END
$insert$;

COMMIT;

-- 확인(읽기 전용)
-- SELECT material_id, material_code, material_name, unit, parent_at, parent_material_id, plate_qty, material_weight
--   FROM tb_material_info WHERE material_name IN ('[E2E] 테스트 개수베이스', '[E2E] 테스트 개수 품목') ORDER BY material_id;
