# 공통 문서 공유·메일 발송 이력 스키마 변경 이력

- 상태: **스크립트 작성, 적용 전**(사용자 적용 필요)
- 날짜: 2026-11-30
- 변경: 신규 테이블 3개 — `tb_common_share_link`, `tb_common_share_access_log`, `tb_common_mail_log`
- 근거: `docs/spec/20261130/20261130_013_공통_문서공유_메일발송이력_설계서.md` 5절
- 제약: `uq_common_share_link_active` — 문서(`tenant_id`, `doc_type`, `doc_ref_id`)당 취소되지 않은 공유는 1건(부분 유니크 인덱스). 만료 공유는 새 공유 생성 시 `canceled_by = SYSTEM_EXPIRED`로 자동 종료
- 영향 범위: 신규 테이블만 추가. 기존 테이블·데이터 영향 없음. FK는 `tb_tenant`만 참조
- MCP 확인(2026-11-30, `s-erp-postgresql-readonly`): 3개 테이블 없음, `tb_customer_info.email_address` 존재, `tb_common_file`의 bigint 키·감사 컬럼 방식 확인
- 미확인: 운영 DB 적용 여부(읽기 전용 MCP로 적용하지 않음)
- 롤백: `20261130_003_rollback.sql`(이력이 있으면 중단)
- 적용 후: `docs/database/db-schema.md` 확인
