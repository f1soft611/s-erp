# 2026-12-03_001 영업 변경 이력 문서 종류 공통코드 변경

## 변경 내용

`CHANGE_DOC_TYPE` 공통코드 그룹에 견적(`SALES_QUOTATION`), 출하계획(`SALES_DELIVERY_PLAN`), 출하등록(`SALES_DELIVERY`), 거래명세서(`SALES_STATEMENT`)를 추가한다. 현재 확인한 `SALES_ORDER` 항목은 유지한다.

## 적용 대상

- `public.tb_common_code_item`
- `public.tb_common_code_group`의 기존 `CHANGE_DOC_TYPE` 그룹을 참조하는 항목

## 영향 범위

- 변경 이력 문서 종류 선택 및 표시에서 네 영업 문서를 사용할 수 있다.
- 테이블 구조 변경이나 업무 데이터 마이그레이션은 없다.
- 사용자가 seed SQL을 실행했다고 알려왔으며, MCP 읽기 전용 조회로 네 코드가 반영된 것을 확인했다.

## 근거 및 검증

- 2026-12-03 `s-erp-postgresql-readonly` MCP로 `tb_common_code_group` 및 `tb_common_code_item` 컬럼을 확인했다.
- 읽기 전용 조회에서 `CHANGE_DOC_TYPE` 그룹 및 `SALES_ORDER` 항목이 존재하고, 이번에 추가할 네 코드 항목은 없음을 확인했다.
- 사용자가 SQL 실행을 알린 후 읽기 전용 조회에서 네 코드와 한글명이 각각 한 건씩 조회됨을 확인했다.
- SQL은 같은 테넌트의 그룹별로 누락된 코드만 삽입하므로 재실행 가능하다.

## 롤백

동일 번호의 `20261203_001_rollback.sql`은 이번 작업에서 추가하는 네 `item_code`만 삭제한다. 다른 문서 종류와 그룹은 변경하지 않는다.
