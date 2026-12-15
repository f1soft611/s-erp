# 공통 좋아요·북마크 테이블(tb_common_reaction) 생성 변경 이력

- 날짜: 2026-12-15
- 상태: **미적용(오너 확인 대기)** — 에이전트는 중앙 DB에 접속·적용하지 않는다.
- 스크립트: `20261215_001_create_common_reaction.sql` / 롤백 `20261215_001_rollback.sql` (`db/migrations/20261215_0900_*`와 동일)
- 설계: `docs/superpowers/specs/2026-12-14-groupware-document-enhancement-design.md` §4.4

## 변경 내용

신규 `tb_common_reaction(reaction_id, tenant_id, target_type, target_id, reaction_type, user_id, created_at)`.
`reaction_type`은 `LIKE`/`BOOKMARK`(CHECK), `UNIQUE(tenant_id, target_type, target_id, reaction_type, user_id)`로 중복을 막고, `(tenant_id, user_id, reaction_type, created_at DESC)` 인덱스는 6단계 북마크 목록용이다.

## 영향 범위

빈 테이블 신설뿐 — 기존 데이터 영향 없음. **적용 순서: 이 스크립트 적용 → 백엔드 배포.**

## 롤백

`DROP TABLE`. 저장된 좋아요·북마크가 사라진다.

## 적용 후 확인(오너 적용 뒤, 읽기 전용 MCP)

테이블·UNIQUE·CHECK·인덱스 존재, 건수 0.
