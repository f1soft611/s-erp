# 20261230_005 Works 업무 표 사용자별 차트 설정

- 날짜: 2026-12-30
- 내용: `tb_groupware_works_chart_dt`(tenant_id, app_id, user_id, charts_json, updated_at) 생성
- 영향 범위: 업무 표 차트 조회·저장. 기존 테이블 변경 없음
- 상태: 중앙 적용 확인(2026-12-30 읽기 전용 조회) 테넌트 DB는 `V7`
- 롤백: `20261230_005_rollback.sql`(저장한 차트 설정이 사라진다)
