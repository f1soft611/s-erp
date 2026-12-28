# 20261228_004 업무일 테이블 생성

- 상태: 중앙 DB(`s-erp_central`)에 객체 존재 확인(읽기 전용 MCP, 2026-12-28). 적용자 미확인, `APPLIED_CENTRAL.md` 기록 없음
- 대상 테이블: `tb_workdate`, `tb_week` (신규, haccp-cloud와 같은 구조)
- 영향 범위: 업무일관리 화면. 기존 테이블 변경 없음
- 롤백: `20261228_004_rollback.sql` (저장한 업무일 데이터 삭제)
- 적용 스크립트: `db/migrations/20261228_1900_create_workday_tables.sql`
