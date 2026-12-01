# PLATFORM_ADMIN 역할 유일 인덱스 추가

- 날짜/작업: 2026-12-01 / 003 (시스템 보호 규칙).
- 근거: `docs/spec/20261201/20261201_001_시스템보호규칙_상세사양서.md` 7절. 대상 DB는 `s-erp_central`.
- 변경 내용: 유일 부분 인덱스 `uq_role_platform_admin` ON `public.tb_role (role_code) WHERE role_code = 'PLATFORM_ADMIN'` 생성(`CREATE UNIQUE INDEX IF NOT EXISTS`). PLATFORM_ADMIN 역할을 전체 DB에서 1건만 허용한다.
- 사전 검사: `PLATFORM_ADMIN` 행이 2건 이상이면 한글 메시지로 `RAISE EXCEPTION`을 내고 중단한다. 데이터는 수정하지 않는다.
- 적용 대상 테이블: `tb_role`(인덱스만 추가, 컬럼 변경 없음).
- 영향 범위: 2번째 `PLATFORM_ADMIN` 역할 생성 시도는 DB에서 거부된다. 현재 1건이므로 기존 데이터에는 영향이 없다.
- 적용 전제: 승인된 DB·테넌트에 적용한다. 002와 순서 의존은 없다.
- 롤백: `20261201_003_rollback_platform_admin_unique_index.sql`(`DROP INDEX IF EXISTS`). 데이터 변경이 없어 롤백이 안전하다.
- 미적용 사항: 이 작업에서 SQL을 실행하지 않았다(MCP는 읽기 전용). 실제 DB에 인덱스가 없다.
- MCP 확인(2026-12-01): `describe_table(tb_role)`로 `role_code`가 `character varying`, NOT NULL임을 확인했고, `query_readonly`로 `PLATFORM_ADMIN` 행 수가 1건(테넌트 1개)임을 집계로만 확인했다. 행 내용은 조회하지 않았다.
- 사본: `docs/database/20261201`과 `backend/DATABASE/20261201`의 003 파일을 동일하게 유지한다.
