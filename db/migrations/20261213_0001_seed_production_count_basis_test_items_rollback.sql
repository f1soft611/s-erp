-- 롤백: 20261213_0001_seed_production_count_basis_test_items.sql
BEGIN;
SET LOCAL lock_timeout = '5s';

DELETE FROM public.tb_material_info
 WHERE tenant_id = 1
   AND material_name IN ('[E2E] 테스트 개수베이스', '[E2E] 테스트 개수 품목');

COMMIT;
