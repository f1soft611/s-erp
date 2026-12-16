# 거래명세서 발행 구분(issue_source) 추가

- 날짜: 2026-12-15
- 상태: **미적용** (오너 확인 후 적용. 실행 기록은 `db/migrations/APPLIED*.md`)
- 대상: `tb_sales_statement_hd.issue_source varchar(10) NOT NULL DEFAULT 'MANUAL'`, CHECK `AUTO`/`MANUAL`.
- 변경: 컬럼 추가 후 비고가 `출하등록 자동 발행`인 기존 행(개발 확인 시 9건)을 `AUTO`로 보정한다. 나머지는 `MANUAL`.
- 영향: 출하 삭제 시 `AUTO` 명세서(해당 출하 상세만 포함)가 함께 삭제된다. 다른 동작은 변하지 않는다.
- 선행: 없음. 배포 순서는 스크립트 적용 후 백엔드 배포.
- 롤백: `20261215_003_rollback.sql` (제약과 컬럼 제거).
- 읽기 전용 MCP: `tb_sales_statement_hd` 컬럼 목록과 비고별 건수를 확인했다(`issue_source` 없음).
- 원본: `db/migrations/20261215_1130_add_statement_issue_source*.sql`
