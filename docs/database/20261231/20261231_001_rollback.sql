-- 새 빌드를 먼저 내린 뒤 실행한다. 남은 새 상태 행은 실패로 닫는다.
BEGIN;
UPDATE public.tb_push_outbox SET status = 'FAILED' WHERE status IN ('QUEUED','SENDING');
UPDATE public.tb_push_delivery SET status = 'EXHAUSTED' WHERE status IN ('QUEUED','SENDING','RETRY_QUEUED');
DROP INDEX public.idx_push_outbox_claim_queued, public.idx_push_delivery_claim_queued;
ALTER TABLE public.tb_push_outbox
  DROP CONSTRAINT chk_push_outbox_status,
  ADD CONSTRAINT chk_push_outbox_status CHECK (status IN (
    'PENDING','PROCESSING','EXPANDED','NO_RECIPIENT','COMPLETED','FAILED'));
ALTER TABLE public.tb_push_delivery
  DROP CONSTRAINT chk_push_delivery_status,
  ADD CONSTRAINT chk_push_delivery_status CHECK (status IN (
    'PENDING','PROCESSING','RETRY_WAIT','SENT','PERMANENT_FAILURE','EXHAUSTED','SUPPRESSED'));
COMMIT;
