# 접속 이력 login_code 조회 인덱스 추가

- 날짜: 2026-12-15
- 상태: **적용됨**(오너 적용, 2026-12-15 읽기 전용 MCP로 `s-erp_central`에 인덱스 생성 확인. 실행 기록은 `db/migrations/APPLIED*.md`)
- 대상: `tb_system_access_log`에 인덱스 `idx_system_access_log_tenant_login (tenant_id, login_code, event_cd, occurred_at DESC)` 추가.
- 변경: 인덱스 1개만 추가한다. 컬럼·데이터 변경 없음.
- 영향: 권한관리 사용자 목록의 "최근 로그인"(계정별 `MAX(occurred_at)`, `event_cd='LOGIN_OK'`) 조회가 `login_code` 기준 인덱스를 쓴다. 기존 인덱스(`tenant_id, occurred_at` / `tenant_id, event_cd, occurred_at`)에는 `login_code`가 없어 계정마다 테넌트의 `LOGIN_OK` 행을 훑는다. 적용 전에도 기능은 동작한다.
- 선행: 없음. 배포 순서 무관.
- 롤백: `20261215_004_rollback.sql` (인덱스 제거).
- 읽기 전용 MCP: `pg_indexes`로 기존 인덱스 3개(PK 포함)와 `login_code` 인덱스 부재를 확인했다.
- 원본: `db/migrations/20261215_1200_add_access_log_login_code_index*.sql`
