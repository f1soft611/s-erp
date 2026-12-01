# PLATFORM_ADMIN 전용 표시 컬럼(platform_only_at) 추가

- 날짜/작업: 2026-12-01 / 002 (시스템 보호 규칙).
- 근거: `docs/spec/20261201/20261201_001_시스템보호규칙_상세사양서.md` 6.1절. 대상 DB는 `s-erp_central`.
- 변경 내용:
  - `tb_module`, `tb_permission`, `tb_system_policy`에 `platform_only_at CHAR(1) NOT NULL DEFAULT 'N'` 추가(`ADD COLUMN IF NOT EXISTS`).
  - CHECK `ck_module_platform_only_at`, `ck_permission_platform_only_at`, `ck_system_policy_platform_only_at` (`IN ('Y','N')`). 제약 존재 검사로 재실행해도 안전하다.
  - 컬럼 COMMENT(한글) 추가. 기존 행은 모두 `'N'`이 된다.
  - `tb_system_policy.system_policy_at`과 `ck_system_policy_system_at`/`ck_system_policy_builtin`은 변경하지 않는다.
- 의미: `platform_only_at='Y'`는 PLATFORM_ADMIN 전용(테넌트 관리자는 보기·수정·권한 부여 불가)을 뜻한다.
- 적용 대상 테이블: `tb_module`, `tb_permission`, `tb_system_policy`.
- 영향 범위: 컬럼 추가뿐이며 기본값이 `'N'`이라 기존 동작은 바뀌지 않는다. 이후 태스크(Java/MyBatis/React)가 이 컬럼을 읽는다. 값 지정은 별도 데이터 작업(예: 004)으로 한다.
- 적용 전제: 승인된 DB·테넌트에 적용한다. 테이블 구조 변경이라 DB 전체에 적용된다.
- 롤백: `20261201_002_rollback_platform_only_flags.sql`. 세 제약과 컬럼을 제거한다. `platform_only_at='Y'`인 행이 하나라도 있으면 데이터가 조용히 사라지지 않도록 `RAISE EXCEPTION`으로 중단한다(004 롤백 등으로 값을 먼저 정리).
- 미적용 사항: 이 작업에서 SQL을 실행하지 않았다(MCP는 읽기 전용). 실제 DB에 컬럼이 없다.
- MCP 확인(2026-12-01, `s-erp-postgresql-readonly`): `describe_table`로 `tb_module`, `tb_permission`, `tb_system_policy`에 `platform_only_at`이 없음을 확인했고, `tb_system_policy.system_policy_at`은 `character`, NOT NULL, 기본 `'N'`임을 확인했다. 테넌트 데이터 행은 조회하지 않았다.
- 사본: `docs/database/20261201`과 `backend/DATABASE/20261201`의 002 파일을 동일하게 유지한다.
