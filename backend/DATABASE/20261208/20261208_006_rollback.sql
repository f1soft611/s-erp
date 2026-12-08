-- 목적: 초콜릿 시드의 안전하지 않은 자동 삭제를 차단한다.
-- 대상: 신규 기준정보를 사용하는 모든 업무 참조를 검토한 뒤에만 별도 취소 계획을 작성한다.
-- 영향: 변경 없음. 선행: 없음. rollback: 해당 없음.
-- PK 외에도 품목/거래처 코드, JSON 이력 등으로 참조될 수 있어 FK 검사만으로 안전한 삭제를 보장할 수 없다.
BEGIN;
DO $guard$
BEGIN
    RAISE EXCEPTION 'Automatic rollback is not supported. Review business references and restore the pre-seed backup in an isolated environment; do not delete by marker.';
END
$guard$;
COMMIT;
