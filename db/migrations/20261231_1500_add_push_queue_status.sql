-- 목적: 옛 빌드가 가져가지 못하는 푸시 대기 상태값 추가
-- 대상: tb_push_outbox, tb_push_delivery
-- 영향: 허용 상태값 확대, 인덱스 추가. 기존 행은 바뀌지 않음
-- 선행: 20261103_001_create_web_push_delivery
-- rollback: 같은 이름의 rollback 파일
-- tenant: V11__add_push_queue_status.sql

BEGIN;

ALTER TABLE public.tb_push_outbox
  DROP CONSTRAINT chk_push_outbox_status,
  ADD CONSTRAINT chk_push_outbox_status CHECK (status IN (
    'PENDING','PROCESSING','EXPANDED','NO_RECIPIENT','COMPLETED','FAILED',
    'QUEUED','SENDING'));

ALTER TABLE public.tb_push_delivery
  DROP CONSTRAINT chk_push_delivery_status,
  ADD CONSTRAINT chk_push_delivery_status CHECK (status IN (
    'PENDING','PROCESSING','RETRY_WAIT','SENT','PERMANENT_FAILURE','EXHAUSTED','SUPPRESSED',
    'QUEUED','SENDING','RETRY_QUEUED'));

CREATE INDEX idx_push_outbox_claim_queued
  ON public.tb_push_outbox (created_at, outbox_id)
  WHERE status IN ('QUEUED','SENDING');

CREATE INDEX idx_push_delivery_claim_queued
  ON public.tb_push_delivery (created_at, delivery_id)
  WHERE status IN ('QUEUED','SENDING','RETRY_QUEUED');

COMMIT;
