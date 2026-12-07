# 2026-12-07 작업표준서 부재료/셋트제품 BOM구분 공통코드

## 변경 내용 및 대상

- `tb_common_code_item`: 대상 tenant의 그룹 `WORK_STANDARD_BOM_TYPE`에 `SUB`(부재료, 30), `SET`(셋트제품, 40) 항목을 추가한다. 배합비 탭은 `PURCHASE`·`SEMI`, 부재료/셋트제품 탭은 `SUB`·`SET`만 선택지로 보여 준다.
- `tb_co_work_standard_sub_material_dt.bom_type`: 한글 라벨 `부재료`로 저장돼 있던 행을 `SUB`로 이관한다.
- `valid_from`, `valid_to` 컬럼은 삭제하지 않는다. 화면·API·쓰기 SQL에서만 제외하며 기존 행의 값은 보존한다(신규 행은 NULL).
- 부재료의 소모공정(`consume_process`)은 컬럼 변경 없이, 같은 작업표준서의 공정절차 탭에 입력된 공정 이름 목록에서 선택한다(공정명 텍스트 저장).

## 영향 범위 및 적용

- SQL 작성만 했으며 업무 DB에 적용하지 않았다. `20261207_001` 적용 후 tenant별로 `target_tenant_id`를 지정해 실행한다. 미적용 tenant는 부재료 탭 BOM 구분 선택지가 비어 있다.
- 읽기 전용 MCP 확인(tenant 1): `WORK_STANDARD_BOM_TYPE` 항목은 PURCHASE, SEMI이며 부재료 `bom_type`은 `부재료` 3건이다. 다른 tenant 데이터는 확인하지 못했다(연결 오류).

## 롤백

`20261207_004_rollback.sql`(psql 전용). 신규 삽입 여부를 적용 전에 기록해 `rollback_sub`, `rollback_set`을 지정하고, 라벨 복원이 필요하면 `revert_sub_label=true`로 실행한다. 롤백 후에도 `SET`으로 저장된 행은 변환되지 않는다.
