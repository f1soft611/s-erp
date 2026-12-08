# 20261208_001 변경 이력 모듈 인사관리(HR) 추가와 사원·부서 연결

- 일자: 2026-12-08
- 배경: `s-erp_central`(운영)에는 `CHANGE_MODULE`에 `HR`(인사관리, 정렬순서 50) 항목이 있고 `CHANGE_DOC_TYPE`의 `EMPLOYEE`(사원)·`DEPARTMENT`(부서)가 그 밑에 연결되어 있다. 그런데 이 상태를 만든 스크립트가 저장소에 없었다 — 이력 계층 시드 `20261202_010_seed_history_doc_type_hierarchy.sql`은 SALES·MATERIALS·QUALITY·COMMON 4개 모듈만 다루고 HR은 빠져 있다. 사원 변경이력 기능(커밋 `8462d6f6`) 적용 때 운영 DB에 직접 반영된 것으로 추정되며, 공식 기록이 없었다.
- 상태: 운영(`s-erp_central`)은 이 스크립트 적용 전부터 이미 반영되어 있음(출처 미상). 개발(`s-erp_central_dev`)은 2026-12-08 09:08 `db/migrations/20261208_1001_add_history_module_hr.sql`(개발 DB 전용 가드 포함 임시 보정)로 먼저 맞춰졌다. 이 스크립트는 그 내용을 정식 번호 체계로 공식화한다.
- 선행: `20261202_001`(그룹 시드), `20261202_005`(EMPLOYEE 문서종류), `20261202_007`(DEPARTMENT 문서종류)

## 변경 내용

| 대상 | 변경 |
|---|---|
| `tb_common_code_item`(`CHANGE_MODULE` 그룹) | `HR`(인사관리, 정렬순서 50) 항목 추가. 이미 있으면 `ON CONFLICT DO NOTHING`으로 건너뜀 |
| `tb_common_code_item`(`CHANGE_DOC_TYPE` 그룹) | `EMPLOYEE`·`DEPARTMENT`의 `parent_item_id`를 `HR` 항목으로 연결. 이미 연결되어 있으면(운영) 그대로 둠(`parent_item_id IS NULL` 조건) |

스키마 변경 없음. 모든 테넌트 대상.

## 롤백

`20261208_001_rollback_history_module_hr.sql` — 이 스크립트가 새로 넣은 `HR` 항목만 지운다(`item_dc = 'history-module-seed:20261208-001'` 표식으로 식별). 다른 항목이 이 `HR` 항목을 상위로 참조 중이면 예외를 던지고 중단한다.

EMPLOYEE·DEPARTMENT의 상위 연결은 **자동으로 되돌리지 않는다** — 이 스크립트 적용 전부터 있던 연결(운영)과 이 스크립트가 새로 만든 연결(신규 환경)을 구분할 수 없어, 일괄 복원이 이미 정상인 상태를 깰 수 있다. 되돌려야 하면 해당 환경에서 직접 확인 후 `parent_item_id`를 `NULL`로 수동 변경한다.

## 영향 범위

공통코드 2개 그룹(`CHANGE_MODULE`, `CHANGE_DOC_TYPE`)의 행 추가·갱신뿐. 다른 테이블·화면 기능에 영향 없음 — 변경 이력 조회 화면에서 사원·부서 변경 이력의 상위 모듈 표시(분류)만 영향받는다.

## 남은 결정 (완료)

`db/migrations/20261208_1000_link_history_doc_type_parents.sql`이 다루던 9개 항목 전체를 정식화했다: HR 2개는 이 스크립트, COMMON(기준정보) 2개는 [20261208_002](20261208_002_change_common_history_doc_types.md), SALES(영업) 5개는 [20261208_003](20261208_003_change_sales_history_doc_types.md).

기존 개발 DB 전용 임시 스크립트 `db/migrations/20261208_1000_link_history_doc_type_parents.sql`·`20261208_1001_add_history_module_hr.sql`(과 각 rollback)은 9개 항목 전부 정식 스크립트로 대체되어 2026-12-08 main 재병합 후 삭제 완료.

## 근거

- FLOW "재고관련 반영사항"(postId 89284041) 6번 항목 — "HR(인사관리) 모듈이 운영 DB에만 있고 저장소 스크립트에는 없습니다. 정식 스크립트로 남길지 결정해 주세요."
