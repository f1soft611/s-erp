# 20261202_003 영업 댓글 멘션 알림 조합 추가

- 날짜: 2026-12-02
- 변경 내용: `tb_notification.chk_notification_event_source` 허용 조합에 (`SALES_COMMENT_MENTION`, `SALES_COMMENT`)을 추가한다. 기존 4개 조합은 유지한다. 컬럼 추가·삭제 없음.
- 적용 대상 테이블: `public.tb_notification`
- 영향 범위: 영업 5종 상세 공통댓글에서 멘션된 사용자에게 공통 알림을 저장할 수 있다. 기존 결재 댓글/쪽지/결재 워크플로/협업공간 알림에는 영향이 없다.
- DB 확인 근거: 읽기 전용 MCP `query_readonly`로 `pg_get_constraintdef`를 조회했다(2026-12-02, 행 데이터 미조회).
- 변경 전 실제 정의(4개 조합):

```sql
CHECK (
  (event_type = 'APPROVAL_COMMENT_MENTION' AND source_type = 'APPROVAL_COMMENT')
  OR (event_type = 'DIRECT_MESSAGE_RECEIVED' AND source_type = 'DIRECT_MESSAGE')
  OR (event_type = 'APPROVAL_WORKFLOW' AND source_type = 'APPROVAL_STATUS_EVENT')
  OR (event_type = 'WORKSPACE_COMMENT_MENTION' AND source_type = 'WORKSPACE_COMMENT')
)
```

- 롤백 여부: 가능. `20261202_003_rollback.sql`은 `event_type='SALES_COMMENT_MENTION'` 알림 행(일회성 알림)을 먼저 삭제한 뒤 4개 조합 정의를 복원한다.
- 스크립트: `20261202_003_add_sales_comment_mention_notification.sql` (BEGIN/COMMIT, `DROP CONSTRAINT IF EXISTS` 후 같은 이름 `ADD CONSTRAINT`로 재실행 가능)
- 실제 적용: 스키마 이력 스크립트이며 이 작업 중 DB에 적용하지 않는다. 사용자가 반영한다.
