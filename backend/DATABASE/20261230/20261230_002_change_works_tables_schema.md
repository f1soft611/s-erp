# Works 업무 표 테이블 생성

- 날짜: 2026-12-30
- 내용: `tb_groupware_works_app_hd`, `_column_dt`, `_group_dt`, `_member_dt`, `_row_dt` 신규
- 영향 범위: 신규 테이블만
- 상태: 미적용 (중앙 DB는 오너가 적용). 읽기 전용 MCP(`s-erp_central`)에서 `tb_groupware_works_*` 테이블이 없음을 2026-12-30 확인
- 테넌트 DB: `V4__create_works_tables.sql`
- 롤백: `20261230_002_rollback.sql` (데이터 삭제)
