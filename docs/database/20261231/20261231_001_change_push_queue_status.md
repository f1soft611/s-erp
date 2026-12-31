# 푸시 대기 상태값 추가 (2026-12-31)

- 내용: `tb_push_outbox`에 `QUEUED`·`SENDING`, `tb_push_delivery`에 `QUEUED`·`SENDING`·`RETRY_QUEUED` 허용, 조회 인덱스 2개.
- 영향: 옛 빌드 동작과 기존 행은 그대로.
- 롤백: `20261231_001_rollback.sql` (새 빌드를 먼저 내린 뒤)
- 상태: 중앙 DB는 오너가 적용(읽기 전용 MCP로 제약·인덱스 확인). 테넌트 DB는 `V11__add_push_queue_status.sql`, 배포 후 일괄 마이그레이션 필요(미적용).
