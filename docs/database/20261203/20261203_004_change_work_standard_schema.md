# 2026-12-03 작업표준서 스키마 및 공통코드

## 변경 내용 및 대상

- `tb_co_work_standard_hd`: 품목별 단일 revision 헤더.
- `tb_co_work_standard_process_dt`: 작업장-공정 연결 및 공정절차.
- `tb_co_work_standard_formula_dt`: 배합비.
- `tb_co_work_standard_sub_material_dt`: 부재료.
- `tb_co_work_standard_set_product_dt`: 셋트제품.
- `tb_common_code_group`, `tb_common_code_item`: 대상 tenant의 `WORK_STANDARD_CHANGE_TYPE` 및 네 변경구분 항목.
- 모든 tenant의 `CHANGE_DOC_TYPE` 그룹에 `WORK_STANDARD`(작업표준서, 140)를 `CHANGE_MODULE.COMMON`(기준정보, 40)의 자식으로 추가한다. `20261202_010` 계층 시드가 선행되어야 한다. 각 tenant의 두 활성 그룹, 그룹 간 상위 관계 및 활성 루트 `COMMON` 항목의 소속·표시명·정렬을 검증하며 누락 또는 불일치 시 전체 시드가 실패한다. 기존 `WORK_STANDARD` 항목의 이름·순서·사용여부·tenant 또는 상위 항목이 맞지 않아도 실패하며 기존 항목을 수정하지 않는다.

## 영향 범위 및 적용

SQL 작성만 했으며 DB에 적용하지 않았다. DDL은 트랜잭션으로 처리하며 `IF NOT EXISTS`를 쓰지 않아 기존 동명 객체가 있으면 즉시 실패한다. 적용 전에 기존 객체/제약이 없는지 확인한다. 참조 무결성 강화를 위해 `tb_user(user_id, tenant_id)`와 `tb_process_group_process(map_id, tenant_id)` 유일 인덱스를 추가해 tenant 복합 FK를 지원한다. 두 인덱스는 전역 PK를 보조하며 행 식별 방식은 바꾸지 않는다. 공통코드 seed는 psql `target_tenant_id`를 지정해 tenant별로 실행하고, 활성 tenant와 활성 루트 그룹만 허용한다. 대상 tenant/공통코드 테이블을 잠그고 기존 비활성 또는 parent가 있는 그룹이면 실패한다. 네 코드의 기존 라벨·사용여부·정렬값이 다르면 실패하며 기존 그룹과 항목은 덮어쓰지 않는다. `ITEM_TYPE`과 `MATERIAL_TYPE`은 변경하지 않는다.

2026-12-03 읽기 전용 MCP에서 대상 다섯 테이블이 없음을 확인하고 품목·사용자·공정 연결 및 공통코드 컬럼과 참조 키/유일 제약을 확인했다. 새 작업표준서 FK는 tenant 복합 키로 격리하며, 활성 여부는 서비스에서 별도로 검증한다. 기존 `tb_material_info(material_id, tenant_id)` 유일 키를 사용하고, 신규 user/process-map 유일 인덱스는 migration provenance에 따라 롤백한다. 배합비 `unit`은 요청값을 신뢰하지 않고 선택 품목 마스터에서 채운 스냅샷이며 조회 시에도 품목 마스터가 authoritative source다.

## 롤백

`20261203_004_rollback.sql`은 psql 전용이며 세부 테이블을 먼저 삭제하고 마지막에 헤더를 삭제한다. 테이블 삭제는 모든 tenant의 데이터를 파괴하므로 적용 전에 백업·의존성과 승인 여부를 확인한다. FK는 CASCADE 없이 제한한다.

`DO NOTHING`은 기존 코드와 이 seed로 삽입된 코드를 구분하지 못한다. 적용 전에 대상 tenant의 그룹과 네 코드 존재 여부, 두 지원 유일 인덱스의 존재 여부를 기록하고, 실제 신규 삽입/생성된 경우에만 `rollback_new`, `rollback_quality`, `rollback_formula`, `rollback_process`, `rollback_group`, `rollback_created_user_tenant_unique`, `rollback_created_process_map_tenant_unique`를 각각 `true`로 지정한다(나머지 `false`). 그룹은 신규 생성되었고 다른 항목이 없을 때만 삭제한다. 이력이 없거나 확실하지 않으면 해당 값을 `false`로 두어 보존한다. 다섯 테이블 모두 이번 DDL로 생성한 것이 확인된 경우에만 `rollback_created_tables=true`로 설정한다. 일부가 기존 객체라면 `false`로 두고 소유권을 확인한 후 별도로 안전한 롤백을 계획한다. `target_tenant_id`와 모든 boolean을 psql 변수로 명시하고 `ON_ERROR_STOP=1`을 사용한다.

공통코드에 이후 추가된 자식이나 다른 참조가 있다면 FK 오류로 전체 트랜잭션이 롤백된다. 변경구분 코드의 롤백은 대상 tenant로 제한한다.

이력 문서 종류 롤백은 모든 tenant에서 `history-code-seed:20261203-004` 표식이 있는 `WORK_STANDARD` 항목만 제거한다. 기존 항목에는 표식을 쓰지 않는다.
