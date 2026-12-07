# 2026-12-07 작업표준서 BOM구분 공통코드

## 변경 내용 및 대상

- `tb_common_code_group`, `tb_common_code_item`: 대상 tenant에 그룹 `WORK_STANDARD_BOM_TYPE`(작업표준서 BOM구분)과 항목 `PURCHASE`(구매품, 10), `SEMI`(반제품, 20)를 추가한다.
- `tb_co_work_standard_formula_dt.bom_type`은 구조 변경이 없다(text NOT NULL DEFAULT ''). 이제 서버가 활성 공통코드 값만 저장하도록 검증한다. 소모공정(`consume_process`)·유효기간(`valid_from`, `valid_to`) 컬럼은 삭제하지 않고 화면·API·쓰기 SQL에서만 제외한다(기존 값 보존).

## 영향 범위 및 적용

- SQL 작성만 했으며 업무 DB에 적용하지 않았다. tenant별로 `target_tenant_id`를 지정해 실행한다. 이 시드가 없는 tenant에서는 배합비 BOM 구분 선택지가 없고 서버가 저장을 거부한다(코드 배포와 같은 시기에 적용해야 한다).
- 기존 동명 그룹이 비활성이거나 상위가 있거나, 기존 항목의 이름·사용여부·정렬이 다르면 실패하며 덮어쓰지 않는다. 잠금(`code_lock_yn`)은 기본 `N`으로 두어 공통코드 화면에서 항목 확장이 가능하다(반제품 동작은 `SEMI` 코드 기준).
- 기존 배합비 행의 `bom_type`은 이관하지 않는다(테스트 데이터). 읽기 전용 MCP 확인: 그룹 `WORK_STANDARD_BOM_TYPE` 0건, 배합비 `bom_type` 값은 모두 빈 문자열(8건). 빈 값은 화면이 구매품으로 보여 주고 저장 시 `PURCHASE`로 저장한다.

## DB 확인 (읽기 전용 MCP, 2026-12-07)

`describe_table`로 `tb_common_code_group`(`code_lock_yn`, `module_cd` 포함)과 `tb_common_code_item` 구조를 확인했고, 제한된 `query_readonly`로 그룹 존재 건수와 `bom_type` 값 분포만 조회했다. 테넌트 행은 기록하지 않았다.

## 롤백

`20261207_001_rollback.sql`(psql 전용). `DO NOTHING`은 기존 코드와 이번에 삽입한 코드를 구분하지 못하므로, 적용 전에 그룹·두 항목의 존재 여부를 기록해 실제로 신규 삽입한 것만 `rollback_purchase`, `rollback_semi`, `rollback_group`을 `true`로 지정한다(불확실하면 `false`). 그룹은 항목이 모두 없을 때만 삭제된다. 롤백해도 배합비 행의 `bom_type` 텍스트는 그대로 남는다.
