# 정책 시스템 필수 표시 (소수점 8개 + 영업관리 3개)

- 날짜/작업: 2026-12-01 / 007. 근거: `docs/spec/20261201/20261201_008_환경설정_메뉴권한전환_상세사양서.md` 5절. 대상 DB는 `s-erp_central`.
- 변경 내용: 제약 `ck_system_policy_builtin`을 제거하고, `tb_system_policy`에서 소수점 `GRID_DECIMAL_*` 8개와 영업관리 `DELIVERY_PLAN_MODE`·`OVER_DELIVERY_POLICY`·`STATEMENT_ISSUE_MODE`의 `system_policy_at`을 `'Y'`로 갱신한다. 소수점 8개는 `platform_only_at`을 `'N'`으로 되돌려 테넌트에게 보이게 한다.
- 건드리지 않는 것: `version`, `value_json`은 바꾸지 않고 `tb_system_policy_history`에도 기록하지 않는다(값 변경이 아닌 분류 표시).
- 적용 대상 테이블: `tb_system_policy`.
- 영향 범위: 기본 DB 기준 11행. 시스템 필수 정책은 정의 수정·삭제가 제한되고 정책 값만 변경 가능하다(화면·서비스 기존 동작). 제약 제거로 이후 `'Y'` 허용 코드는 서비스가 관리한다.
- 적용 전제: 20261201_002, 20261201_004 적용 후 실행. 재실행해도 결과는 같다(멱등).
- 롤백: `20261201_007_rollback_mark_policies_system_required.sql`. 소수점·`STATEMENT_ISSUE_MODE`를 `'N'`으로, 소수점은 `platform_only_at='Y'`로 되돌리고 제약을 재생성한다. 이후 새 `'Y'` 행이 제약에 어긋나면 롤백이 실패한다.
- MCP 확인(2026-12-01): `describe_table`, `pg_constraint` 조회, 코드·분류·플래그별 집계만 조회했다. 정책 값(`value_json`)은 조회하지 않았다.
- 미적용 사항: 이 작업에서 SQL을 실행하지 않았다(MCP는 읽기 전용). 이후 리뷰 시점(2026-12-01) 읽기 전용 MCP 조회로 central DB에는 이미 반영돼 있음을 확인했다(적용 주체·시점 미확인). 다른 테넌트 DB는 별도 적용이 필요하다.
- 사본: `backend/DATABASE/20261201`에 동일 파일 유지.
