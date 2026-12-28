# 휴무 명칭 변경 (회사휴일 → 휴무일)

- 상태: 중앙 DB 반영 확인(읽기 전용 MCP, 2026-12-28). 적용자 미확인, `APPLIED_CENTRAL.md` 기록 없음
- 날짜: 2026-12-28
- 내용: 공통코드 WORKDAY_TYPE/COMPANY_HOLIDAY 이름과 생성된 업무일의 휴일명을 바꾼다
- 대상 테이블: tb_common_code_item, tb_workdate (스키마 변경 없음)
- 영향 범위: 업무일관리와 담당업무 달력의 휴무 표시. 확인 시점 193행(읽기 전용 MCP)
- 적용 스크립트: `db/migrations/20261228_1902_rename_company_holiday.sql`
- 롤백: 있음(`20261228_006_rollback.sql`)
