# 20261230_004 Works 업무 표 작성일 조회 인덱스

- 날짜: 2026-12-30
- 내용: `idx_gw_works_row_created (tenant_id, app_id, created_at) WHERE deleted_yn = 'N'` 추가
- 영향 범위: 업무 표 행 조회 속도. 데이터·컬럼 변경 없음
- 상태: 중앙 적용 확인(2026-12-30 읽기 전용 조회) 테넌트 DB는 `V6`
- 롤백: `20261230_004_rollback.sql`
