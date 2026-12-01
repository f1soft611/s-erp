-- 롤백 시 문서당 활성 공유 중복 방지 보장이 사라진다. 사전 승인과 영향 검토 후에만 실행한다.
DROP INDEX public.uq_common_share_link_active;
