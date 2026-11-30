# 협업공간 멘션 알림 이벤트 허용 변경 이력

- 상태: **스크립트 작성, 적용 전**(사용자 적용 필요)
- 날짜: 2026-11-30
- 변경: `tb_notification.chk_notification_event_source`에 (`WORKSPACE_COMMENT_MENTION`, `WORKSPACE_COMMENT`) 쌍 추가
- 대상 테이블: `tb_notification`(구조 변경 없음, 체크 제약만)
- 영향 범위: 기존 행·이벤트 영향 없음. 적용 전에는 멘션이 포함된 협업공간 댓글 저장이 제약 오류로 실패
- MCP 확인: `pg_constraint`로 기존 제약 정의 확인(2026-11-30)
- 롤백: `20261130_002_rollback.sql`(협업공간 알림이 있으면 중단)
- 적용 후: `db-schema.md` 알림 항목 갱신
