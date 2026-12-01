# 소수점 관리 정책 8개 PLATFORM_ADMIN 전용 표시

- 날짜/작업: 2026-12-01 / 004 (시스템 보호 규칙, 데이터 스크립트).
- 근거: `docs/spec/20261201/20261201_001_시스템보호규칙_상세사양서.md` 8절. 대상 DB는 `s-erp_central`.
- 변경 내용: `tb_system_policy`에서 `policy_code`가 `GRID_DECIMAL_COMMON`, `GRID_DECIMAL_GROUPWARE`, `GRID_DECIMAL_HR`, `GRID_DECIMAL_MATERIALS`, `GRID_DECIMAL_PRODUCTION`, `GRID_DECIMAL_QUALITY`, `GRID_DECIMAL_SALES`, `GRID_DECIMAL_SETTINGS`인 행의 `platform_only_at`을 `'Y'`로, `updated_at`을 `CURRENT_TIMESTAMP`로 갱신한다.
- 건드리지 않는 것: `version`, `value_json`, `system_policy_at`은 변경하지 않고 `tb_system_policy_history`에도 기록하지 않는다(값 변경이 아닌 분류 표시).
- 사전 검사: `platform_only_at` 컬럼이 없으면 `RAISE EXCEPTION`으로 20261201_002를 먼저 적용하라고 알리고 중단한다. 테넌트마다 8개가 모두 있는지 확인하며 부족하면 `RAISE NOTICE`만 내고 존재하는 행만 갱신한다. 마지막에 갱신 행 수와 대상 테넌트 수를 `RAISE NOTICE`로 출력한다.
- 의미: `platform_only_at`은 `system_policy_at`과 독립이다. `system_policy_at`은 'built-in 기본 정책' 의미이고 `ck_system_policy_builtin`이 `DELIVERY_PLAN_MODE`/`OVER_DELIVERY_POLICY`일 때만 `'Y'`를 허용하므로 소수점 정책에 재사용할 수 없다. `DELIVERY_PLAN_MODE`/`OVER_DELIVERY_POLICY`는 계속 테넌트 관리 가능하다(`platform_only_at='N'`).
- 적용 대상 테이블: `tb_system_policy`.
- 영향 범위: 기본 DB 기준 8행(테넌트 1개). 값·버전은 그대로여서 기존 정책 값 조회·적용은 변하지 않는다. 테넌트 관리자에게 이 정책의 조회·수정을 막는 것은 이후 백엔드/프런트 작업의 몫이다.
- 적용 전제: 승인된 DB·테넌트에 적용하며 20261201_002 적용 후에만 실행한다. 재실행해도 결과는 같다(멱등).
- 롤백: `20261201_004_rollback_mark_grid_decimal_policies_platform_only.sql`. 같은 8개 코드를 `'N'`으로 되돌리고 `updated_at`을 갱신한다. 컬럼이 없으면 중단한다.
- 미적용 사항: 이 작업에서 SQL을 실행하지 않았다(MCP는 읽기 전용). 실제 DB 값은 그대로 `'N'`(컬럼 자체도 없음)이다.
- MCP 확인(2026-12-01): `query_readonly`로 `policy_code`, `category_nm`, `system_policy_at`별 집계만 조회했다. 8개 코드가 분류 `소수점 관리`, `system_policy_at='N'`, 코드당 1행으로 존재함을 확인했다(`DELIVERY_PLAN_MODE`/`OVER_DELIVERY_POLICY`는 `'Y'`). 정책 값(`value_json`)은 조회하지 않았다.
- 사본: `docs/database/20261201`과 `backend/DATABASE/20261201`의 004 파일을 동일하게 유지한다.
