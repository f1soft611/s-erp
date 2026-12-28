# 20261228_003 공유일정 알림 조합

- 날짜: 2026-12-28
- 내용: `tb_notification.chk_notification_event_source`에 `SCHEDULE_SHARED` / `SCHEDULE` 추가
- 대상/영향: 알림함, 푸시. 기존 데이터 변경 없음
- 상태: **적용됨**(2026-12-28 읽기 전용 MCP로 제약 정의 확인)
- 롤백: 가능. 공유일정 알림을 삭제한 뒤 이전 제약 복원
