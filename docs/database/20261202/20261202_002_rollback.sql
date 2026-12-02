-- [롤백] 20261202_002 시스템 댓글 이벤트 코드 확장
-- 경고: DOC_CREATED/DOC_UPDATED/DOC_DELETED 행이 남아 있으면 이전 정의(13종) 복원이 실패하므로 아래 검사에서 중단한다.
--       이 스크립트는 데이터를 삭제하지 않는다. 운영자가 해당 SYSTEM 댓글을 확인한 뒤 의도적으로 직접 제거한 다음 다시 실행한다.
BEGIN;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.tb_common_comment
        WHERE event_type IN ('DOC_CREATED', 'DOC_UPDATED', 'DOC_DELETED')
    ) THEN
        RAISE EXCEPTION 'Cannot roll back while DOC_CREATED/DOC_UPDATED/DOC_DELETED system comments exist';
    END IF;
END;
$$;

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
                'REFERENCE_CONFIRMED', 'REFERENCE_ADDED', 'FINAL_CONFIRMATION_CONFIRMED'
            )
        )
    );

COMMIT;
