-- 20261126_001 롤백: 인사관리 그리드 소수점 정책 삭제
-- 정책 화면에서 값을 바꾼 뒤에는 변경 이력(tb_system_policy_history)이 남는다. 이력은 정책 테이블을 FK로 참조하지 않아 그대로 남으며, 필요하면 별도로 정리한다.

DELETE FROM tb_system_policy
WHERE policy_code = 'GRID_DECIMAL_HR';
