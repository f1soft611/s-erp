-- 2026-12-01: 기존 공유 테이블에 누락된 인덱스를 사용자가 적용한 SQL.
-- 재실행 전 대상 DB와 인덱스 존재 여부, 활성 공유 중복을 확인한다.
CREATE UNIQUE INDEX uq_common_share_link_active
ON public.tb_common_share_link (tenant_id, doc_type, doc_ref_id)
WHERE canceled_yn = 'N';
