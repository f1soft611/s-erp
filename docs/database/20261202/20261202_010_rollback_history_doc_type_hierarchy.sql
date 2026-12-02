-- 자동 롤백 금지: 기존 행의 부모 관계와 이후 변경을 구별할 수 없다.
-- 적용 전 백업과 현재 참조를 검토해 상위 ID를 복원하고,
-- 본 시드로 생성한 행만 참조 여부를 확인한 후 수동 삭제한다.
DO $guard$
BEGIN
    RAISE EXCEPTION 'Manual rollback from the pre-application backup is required.';
END
$guard$;
