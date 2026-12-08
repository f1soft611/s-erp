# 20261208_002 기준정보(COMMON) 변경 이력 문서 종류 거래처·창고 상위 연결

- 일자: 2026-12-08
- 배경: `s-erp_central`(운영)에는 `CHANGE_DOC_TYPE`의 `CUSTOMER`(거래처)·`WAREHOUSE`(창고)가 `COMMON`(기준정보) 모듈 밑에 연결되어 있으나, 그걸 넣은 스크립트가 저장소에 없었다. `20261202_010_seed_history_doc_type_hierarchy.sql`은 `MATERIAL`·`ITEM_PURCHASE_PRICE`·`ITEM_SALES_PRICE`만 `COMMON` 밑으로 연결하고, 나중에 `20261202_007`이 추가한 `CUSTOMER`·`WAREHOUSE`·`DEPARTMENT`는 항목만 추가하고 상위 연결은 하지 않았다. `DEPARTMENT`(HR)는 [20261208_001](20261208_001_change_history_module_hr.md)에서 이미 처리했다.
- 선행: `20261202_001`(그룹 시드), `20261202_007`(`CUSTOMER`·`WAREHOUSE` 문서종류), `20261202_010`(`COMMON` 모듈 항목)

## 변경 내용

| 대상 | 변경 |
|---|---|
| `tb_common_code_item`(`CHANGE_DOC_TYPE` 그룹) | `CUSTOMER`·`WAREHOUSE`의 `parent_item_id`를 기존 `COMMON` 모듈 항목으로 연결. 이미 연결되어 있으면(운영) 그대로 둠(`parent_item_id IS NULL` 조건) |

신규 행 추가 없음(모듈·문서종류 항목 모두 이미 존재). 스키마 변경 없음. 모든 테넌트 대상. DB 이름 제약 없음 — 운영에서 재실행해도 안전.

## 범위

`db/migrations/20261208_1000_link_history_doc_type_parents.sql`이 다루던 9개 항목 중 **COMMON(기준정보) 2개만** 정식화한다. 나머지:
- HR 2개(`EMPLOYEE`·`DEPARTMENT`) → [20261208_001](20261208_001_change_history_module_hr.md)에서 처리
- SALES(영업) 5개(`SALES_QUOTATION`·`SALES_DELIVERY_PLAN`·`SALES_DELIVERY`·`SALES_STATEMENT`·`SALES_DESTINATION`)는 **범위에서 제외** — 영업 담당자(김기형 차장)가 별도로 정리할 예정

## 롤백

자동 롤백 없음(`20261208_002_rollback_common_history_doc_types.sql`은 즉시 예외를 던진다). 이 스크립트는 기존 항목 간 연결(UPDATE)만 하고 새 행을 추가하지 않아, 적용 전부터 있던 연결(운영)과 새로 생긴 연결(신규 환경)을 구분할 방법이 없다. 되돌려야 하면 해당 환경에서 직접 확인 후 수동으로 `parent_item_id`를 `NULL`로 바꾼다.

## 영향 범위

공통코드 1개 그룹(`CHANGE_DOC_TYPE`)의 2개 행 갱신뿐. 변경 이력 조회 화면(`settings/system/history`)에서 "기준정보" 모듈 선택 시 거래처·창고 변경 이력이 문서 종류 드롭다운에 나타나도록 하는 효과만 있다(`ChangeHistoryTab.tsx`의 모듈→문서종류 연쇄 필터).

## 근거

- FLOW "재고관련 반영사항"(postId 89284041) 6번 항목, `db/migrations/20261208_1000_link_history_doc_type_parents.sql` 주석
