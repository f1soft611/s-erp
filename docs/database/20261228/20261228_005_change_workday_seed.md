# 20261228_005 업무일관리 메뉴·공통코드 seed

- 상태: 중앙 DB(`s-erp_central`)에 객체 존재 확인(읽기 전용 MCP, 2026-12-28). 적용자 미확인, `APPLIED_CENTRAL.md` 기록 없음
- 대상: 공통코드 `WORKDAY_TYPE` 5건, 메뉴 `CO_WORKDAY`와 권한(READ/CREATE/UPDATE)
- 영향 범위: 사용 중인 전체 테넌트, `CO_COM_CODE` 권한이 있는 역할
- 롤백: `20261228_005_rollback.sql`
- 적용 스크립트: `db/migrations/20261228_1901_seed_workday_menu_and_codes.sql`
