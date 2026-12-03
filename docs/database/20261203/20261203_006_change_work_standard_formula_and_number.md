# 작업표준서 배합비 레거시 필드 및 번호 발급 스키마 변경

- 변경일: 2026-12-03
- 작업: 20261203_006
- 대상: `tb_co_work_standard_hd`, `tb_co_work_standard_formula_dt`, `tb_co_work_standard_process_dt`
- 적용 SQL: `20261203_006_extend_work_standard_formula_and_number.sql`
- 롤백 SQL: `20261203_006_rollback.sql`

## 변경 내용

- 배합 상세의 기존 `process_name`, `input_qty`, `ratio`, `lot_input`, `substitute`, `remark` 컬럼을 요청된 레거시 업무 필드인 `input_order`, `content_percent`, `consume_process`, `bom_type`, `material_dissolving`, `valid_from`, `valid_to`로 교체한다.
- `input_order`는 작업표준서별로 유일하게 제한한다. 함량(%)은 0~100, 유효기간은 종료일이 시작일보다 빠르지 않도록 제한한다.
- 작업표준서 번호의 tenant 내 중복을 막는 unique 제약을 추가한다. 번호 자체는 기존 `tb_id_sequence`를 사용하는 서버 로직에서 생성한다.
- 공정 `qty`와 `work_minutes`가 정수인 데이터만 허용한다.
- 변경 SQL은 배합 상세 데이터가 이미 있으면 중단하여 기존 값을 삭제하지 않는다.

## 영향 범위

- 배합 상세의 구 저장 컬럼을 신규 계약으로 교체하므로 작업표준서 등록 API와 화면의 투입순서·함량·소모공정·BOM구분·원료풀기·유효기간 계약이 함께 배포되어야 한다.
- 조회된 PostgreSQL 메타데이터에는 기존 배합 컬럼만 있으며, 제공된 read-only MCP 조회 기록에서는 배합 행이 없어 이 변경을 설계했다. DDL은 적용하지 않았다.
- 격리 테스트 DB 쓰기 전용 MCP가 현재 세션에 노출되지 않아 실제 DB 변경과 PostgreSQL 트랜잭션 테스트는 수행하지 않았다.

## 롤백

- 롤백은 신규 배합 행이 있으면 중단한다. 신규 데이터는 기존 컬럼으로 의미 손실 없이 변환할 수 없으므로 삭제하지 않는다.
- 배합 행이 없을 때만 신규 컬럼·제약을 제거하고 기존 컬럼을 복원한다. 작업표준서 번호 값은 헤더의 기존 `management_no` 컬럼을 계속 사용하므로 번호 값을 변환하지 않는다.
- 공정 정수 제약과 번호 유일 제약을 제거한다.
