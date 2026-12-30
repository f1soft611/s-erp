# 20261230_006 Works 업무 표 알림

- 날짜: 2026-12-30
- 내용: `works_app_hd`에 notify_yn, notify_user_column_id, notify_status_column_id 추가, `works_notify_dt` 생성, `tb_notification` 허용 조합에 (WORKS_ROW_CHANGED, WORKS_EVENT) 추가
- 영향 범위: 업무 표 조회·저장, 알림 목록 조회. 새 백엔드를 띄우기 전에 적용해야 한다
- 상태: 미적용(오너 적용 대기). 테넌트 DB는 `V8`
- 롤백: `20261230_006_rollback.sql`(Works 알림 행을 지운다)
