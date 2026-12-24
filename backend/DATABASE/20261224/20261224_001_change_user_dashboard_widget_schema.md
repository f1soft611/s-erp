# 20261224_001 위젯 설정 테이블

- 날짜: 2026-12-24
- 내용: `tb_user_dashboard_widget` 신규 생성
- 대상/영향: 나의 담당업무 위젯 설정 조회·저장. 기존 테이블 변경 없음
- 상태: 적용됨(오너 적용, 2026-12-24 `s-erp_central`에서 MCP로 컬럼 확인). 적용 파일 `db/migrations/20261224_1000_create_user_dashboard_widget.sql`
- 롤백: `20261224_001_rollback.sql`(저장된 설정 삭제)
- MCP 확인(2026-12-24, `s-erp_central`): 해당 테이블 없음, `tb_user_menu_favorite.user_id`는 bigint
