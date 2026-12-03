# 작업표준서 배합비 투입순서 중복 허용

- 변경일: 2026-12-03
- 작업: 20261203_007
- 대상: `tb_co_work_standard_formula_dt`
- 적용 SQL: `20261203_007_allow_duplicate_work_standard_input_order.sql`
- 롤백 SQL: `20261203_007_rollback.sql`

## 변경 내용

- 한 작업표준서의 여러 배합 행에서 같은 `input_order` 값을 사용할 수 있도록 `uq_co_work_standard_formula_input_order` 제약을 제거한다.
- 행 표시 순서를 관리하는 `(tenant_id, work_standard_id, sort_seq)` 고유 제약은 유지한다.
- 서버와 화면은 투입순서 중복을 허용한다. 공정 투입원료 도움창에서는 같은 투입순서의 원료들을 하나의 항목으로 묶어 순서값을 한 번 저장한다.

## 근거 및 영향 범위

- 구현 전 read-only PostgreSQL MCP에서 `tb_co_work_standard_formula_dt` 메타데이터와 제약을 확인했다. 현재 DB에는 `uq_co_work_standard_formula_input_order` 및 행 순서 제약이 각각 존재한다.
- 기존 행을 갱신하거나 삭제하지 않는다. 이 변경은 투입순서의 고유 제약만 해제하며 행 순서와 전체 저장 트랜잭션에는 영향을 주지 않는다.
- 이 세션에서는 읽기 전용 DB MCP만 사용 가능하므로 SQL을 실제 DB에 적용하지 않았다.

## 롤백

- 중복 투입순서가 존재하면 롤백은 예외로 중단하고 데이터를 변경하지 않는다.
- 중복이 없을 때만 기존 unique 제약을 복원한다.
