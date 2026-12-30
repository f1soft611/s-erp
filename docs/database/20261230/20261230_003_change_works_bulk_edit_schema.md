# 20261230_003 Works 업무 표 컬럼 일괄 입력 설정

- 날짜: 2026-12-30
- 내용: `tb_groupware_works_column_dt.bulk_edit_yn CHAR(1) NOT NULL DEFAULT 'N'` 추가
- 영향 범위: 업무 표 컬럼 조회·저장 API, 컬럼 설정 창, 업무 표 그리드의 일괄 입력
- 순서: 중앙 DB에 이 스크립트를 적용한 뒤 백엔드를 다시 띄운다. 테넌트 DB는 `V5`
- 상태: 중앙 적용 확인(2026-12-30 읽기 전용 조회)
- 롤백: `20261230_003_rollback.sql`
