-- 20261126_001 인사관리 그리드 소수점 정책 시드
-- tb_module 의 사용 중 HR 모듈마다 GRID_DECIMAL_HR 정책을 만든다.
-- 값: number(수량) 0자리, decimal(단가) 1자리, currency(금액) 0자리. 반올림 HALF_UP, 0 표시 FIXED.
-- 이미 있는 테넌트는 건너뛴다(재실행해도 기존 값을 덮어쓰지 않는다).

INSERT INTO tb_system_policy (
    tenant_id, policy_code, policy_nm, category_nm, policy_dc, value_type,
    value_json, options_json, min_value, max_value, unit_nm, version, system_policy_at
)
SELECT m.tenant_id,
       'GRID_DECIMAL_HR',
       '인사관리 소수점 자릿수',
       '소수점 관리',
       '인사관리 모듈 그리드의 수량·단가·금액 기본 소수점 자릿수입니다.',
       'NUMBER',
       '{"number":{"places":0,"rounding":"HALF_UP","trailingZeros":"FIXED"},"decimal":{"places":1,"rounding":"HALF_UP","trailingZeros":"FIXED"},"currency":{"places":0,"rounding":"HALF_UP","trailingZeros":"FIXED"}}'::jsonb,
       '[]'::jsonb,
       0, 6, '자리', 1, 'N'
FROM tb_module m
WHERE m.use_at = 'Y'
  AND upper(m.module_code) = 'HR'
  AND NOT EXISTS (
    SELECT 1 FROM tb_system_policy p
    WHERE p.tenant_id = m.tenant_id AND p.policy_code = 'GRID_DECIMAL_HR'
);
