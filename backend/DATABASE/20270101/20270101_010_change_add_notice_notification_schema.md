# 20270101_010 — 공지사항 전체 알림

- 날짜: 2027-01-01
- 내용: `tb_notification.chk_notification_event_source`에 `NOTICE_POSTED`/`NOTICE` 추가
- 대상: `tb_notification`
- 영향 범위: 공지 등록(전체 알림 선택 시), 알림함. 테넌트는 `V22`
- 롤백: `20270101_010_rollback.sql`(공지 알림 삭제 후 제약 복원)
- 상태: 중앙 DB 적용 확인(2027-01-02, 읽기 전용 MCP). 테넌트 V22 미확인. 적용 실행본 `db/migrations/20270101_1800_add_notice_notification.sql`
