-- [적용 전] 2026-12-02 영업 상세 공통댓글: 시스템 댓글 이벤트 코드 확장
-- 대상: public.tb_common_comment 의 chk_tb_common_comment_event_type
-- 변경: SYSTEM 허용 event_type 13종에 DOC_CREATED, DOC_UPDATED, DOC_DELETED 3종을 추가한다(총 16종). USER 분기(event_type IS NULL)는 변경하지 않는다.
-- 읽기 전용 MCP 확인(2026-12-02): 실제 DB 정의는 13종이며 20261030_006 의 12종 목록은 최신이 아니다. 기존 값 13종을 모두 유지한다.
-- 재실행 안전: DROP CONSTRAINT IF EXISTS 후 같은 이름으로 ADD CONSTRAINT 한다.
BEGIN;

ALTER TABLE public.tb_common_comment
    DROP CONSTRAINT IF EXISTS chk_tb_common_comment_event_type;

ALTER TABLE public.tb_common_comment
    ADD CONSTRAINT chk_tb_common_comment_event_type
    CHECK (
        (comment_type = 'USER' AND event_type IS NULL)
        OR (
            comment_type = 'SYSTEM'
            AND event_type IS NOT NULL
            AND length(btrim(event_type)) > 0
            AND event_type IN (
                'APPROVED', 'REJECTED', 'RETURNED', 'DRAFT_SAVED', 'SUBMITTED', 'RESUBMITTED',
                'COMPLETED', 'DELETED', 'SUBMISSION_CANCELED', 'APPROVAL_CANCELED',
                'REFERENCE_CONFIRMED', 'REFERENCE_ADDED', 'FINAL_CONFIRMATION_CONFIRMED',
                'DOC_CREATED', 'DOC_UPDATED', 'DOC_DELETED'
            )
        )
    );

COMMIT;
