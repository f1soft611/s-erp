# 할 일 반복 컬럼

- 날짜: 2026-12-31
- 상태: 중앙 DB 적용 확인(2026-12-31 읽기 전용 조회). 테넌트 DB는 배포 후 일괄 마이그레이션
- 대상: `tb_groupware_todo_hd`에 `repeat_type VARCHAR(10)`, `repeat_day SMALLINT` (NULL 허용, check 2개)
- 영향 범위: 기존 행은 반복 안 함. 적용 전에 새 백엔드를 띄우면 할 일 조회·저장이 실패한다
- 테넌트: `V12__add_todo_repeat.sql` (일괄 마이그레이션)
- 롤백: `20261231_002_rollback.sql` (저장한 반복 설정은 사라진다)
