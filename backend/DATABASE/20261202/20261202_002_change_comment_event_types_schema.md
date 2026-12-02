# 20261202_002 시스템 댓글 이벤트 코드 확장

- 날짜: 2026-12-02
- 변경 내용: `tb_common_comment.chk_tb_common_comment_event_type`의 SYSTEM 허용 `event_type`에 영업 상세 문서 변경 이력용 `DOC_CREATED`, `DOC_UPDATED`, `DOC_DELETED` 3종을 추가한다. 기존 13종과 USER 분기(`event_type IS NULL`)는 그대로 둔다. 컬럼 추가·삭제 없음.
- 적용 대상 테이블: `public.tb_common_comment`
- 영향 범위: 수주 등 영업 5종 상세의 공통댓글 타임라인에 등록/변경/삭제 시스템 댓글을 저장할 수 있다. 기존 결재 시스템 댓글과 사용자 댓글 저장에는 영향이 없다.
- DB 확인 근거: 읽기 전용 MCP `query_readonly`로 `pg_get_constraintdef`를 조회했다(2026-12-02, 행 데이터 미조회). `20261030_006`의 12종 목록은 최신이 아니며 실제 정의는 13종이다.
- 변경 전 실제 정의(13종):

```sql
CHECK (
  (comment_type = 'USER' AND event_type IS NULL)
  OR (comment_type = 'SYSTEM' AND event_type IS NOT NULL AND length(btrim(event_type)) > 0
      AND event_type IN ('APPROVED','REJECTED','RETURNED','DRAFT_SAVED','SUBMITTED','RESUBMITTED',
                         'COMPLETED','DELETED','SUBMISSION_CANCELED','APPROVAL_CANCELED',
                         'REFERENCE_CONFIRMED','REFERENCE_ADDED','FINAL_CONFIRMATION_CONFIRMED'))
)
```

- 롤백 여부: 조건부 가능. `20261202_002_rollback.sql`은 `DOC_*` SYSTEM 댓글이 남아 있으면 예외로 중단하며 데이터를 삭제하지 않는다. 운영자가 해당 행을 확인한 뒤 직접 제거해야 한다.
- 스크립트: `20261202_002_extend_comment_event_types.sql` (BEGIN/COMMIT, `DROP CONSTRAINT IF EXISTS` 후 같은 이름 `ADD CONSTRAINT`로 재실행 가능)
- 실제 적용: 스키마 이력 스크립트이며 이 작업 중 DB에 적용하지 않는다. 사용자가 반영한다.
