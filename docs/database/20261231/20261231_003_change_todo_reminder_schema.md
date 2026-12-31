# 할 일 알림

- 날짜: 2026-12-31
- 상태: 중앙 DB 적용 확인(2026-12-31 읽기 전용 조회). 테넌트 DB는 배포 후 일괄 마이그레이션
- 대상: `tb_groupware_todo_hd`(`remind_type`, `remind_time`, `remind_at`, 부분 인덱스), `tb_groupware_todo_remind_dt`(신규), `tb_notification` 알림 종류 제약
- 영향 범위: 적용 전에 새 백엔드를 띄우면 할 일과 **알림함 조회**가 실패한다
- 테넌트: `V13__add_todo_reminder.sql` (일괄 마이그레이션)
- 롤백: `20261231_003_rollback.sql` (알림 설정과 받은 할 일 알림은 사라진다)
