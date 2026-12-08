-- 1회성 데이터 정리 스크립트 (영구 보관 불필요, 실행 후 삭제해도 됨)
-- 대상: tenant_id = 1 (T1358606250) 품목 테스트 데이터
-- 목적: 기존 품군(parent_at='Y')/품규(parent_material_id 있음) 관계에 맞춰 material_division_code를 채우고,
--       제품 중 일부를 셋트 샘플로 지정, 나머지 제품/반제품은 기타로 채운다.
-- 전제: 20261208_004_create_material_division_and_plate_qty.sql 적용 완료(컬럼 존재) 후 실행.

BEGIN;

-- 1) 품군: 이미 하위 품목을 가진 반제품(품군) → GROUP
UPDATE tb_material_info
SET material_division_code = 'GROUP'
WHERE tenant_id = 1
  AND parent_at = 'Y'
  AND (material_division_code IS NULL OR material_division_code = '');

-- 2) 품규: 상위 품목(품군)에 속한 제품 → SPEC
UPDATE tb_material_info
SET material_division_code = 'SPEC'
WHERE tenant_id = 1
  AND parent_material_id IS NOT NULL
  AND (material_division_code IS NULL OR material_division_code = '');

-- 3) 셋트 샘플: 제품 중 일부를 셋트로 지정 (샘플 품목 002/008/014/020)
UPDATE tb_material_info
SET material_division_code = 'SET'
WHERE tenant_id = 1
  AND material_id IN (5, 11, 17, 23)
  AND material_type_code = 'PRODUCT';

-- 4) 나머지 제품/반제품은 기타로 채움 (위 1~3에서 이미 채워진 행은 조건에서 제외됨)
UPDATE tb_material_info
SET material_division_code = 'ETC'
WHERE tenant_id = 1
  AND material_type_code IN ('SEMI', 'PRODUCT')
  AND (material_division_code IS NULL OR material_division_code = '');

COMMIT;

-- 확인용 조회
-- SELECT material_id, material_code, material_name, material_type_code, parent_at, parent_material_id, material_division_code
-- FROM tb_material_info WHERE tenant_id = 1 AND material_type_code IN ('SEMI','PRODUCT') ORDER BY material_id;
