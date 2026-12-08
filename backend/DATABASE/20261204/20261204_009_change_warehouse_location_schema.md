# 20261204_014 창고 Location·품목 기본 보관위치 스키마 변경 이력

- 일자: 2026-12-04
- 근거
  - [작업지시서](../../directions/20261204/20261204_014_창고Location_품목기본위치_작업지시서.md)
  - [상세사양서 2절](../../spec/20261204/20261204_014_창고Location_품목기본위치_상세사양서.md)
- 상태: **`s-erp_central_dev` 적용 완료(2026-12-04)**. 사용자 승인에 따라 에이전트가 일회성 JDBC 실행기로 1·2·3번을 순서대로 실행했고, 세 스크립트 모두 정상 완료됐다. 3번은 NOTICE "1개 테넌트 건너뜀"(`CHANGE_DOC_TYPE` 그룹 없음). 적용 결과는 6절.

## 1. 파일과 적용 순서

| 순서 | 파일 | 내용 | 롤백 |
|---|---|---|---|
| 1 | `20261204_009_create_warehouse_location.sql` | 마스터·품목 지정 테이블, 미지정 행 일괄 생성, 가입고·입고 상세 `location_code`, Location FK 5개 | `20261204_009_rollback_warehouse_location.sql` |
| 2 | `20261204_009_seed_warehouse_location_menu.sql` | 메뉴 `CO_LOCATION`(Location관리, `/co/master/location`). 권한은 `CO_WAREHOUSE`에서 복제하고, UPDATE 권한 역할에는 DELETE를 추가 | `20261204_009_rollback_warehouse_location_menu.sql` |
| 3 | `20261204_009_seed_warehouse_location_history_code.sql` | 공통코드 `CHANGE_DOC_TYPE`에 `WAREHOUSE_LOCATION`(Location) 추가. 계층이 없는 테넌트는 건너뜀(NOTICE) | `20261204_009_rollback_warehouse_location_history_code.sql` |

- 선행 스크립트: 20261202_002(`tb_material_lot`), 20261202_003·004(`tb_stock_*`)
- 1번은 백엔드 코드보다 **먼저** 적용해야 한다. 새 코드는 `tb_purchase_arrival_dt.location_code`, `tb_purchase_receipt_dt.location_code`, `tb_warehouse_location`을 읽는다.
- 2번은 화면 코드를 반영한 뒤 적용한다.
- 이미 적용된 DB에서 1번을 다시 실행하면 preflight에서 중단하고 아무것도 바꾸지 않는다. 2·3번은 다시 실행해도 안전하다.

## 2. 변경 내용

| 대상 | 변경 |
|---|---|
| `tb_warehouse_location`(신규) | 창고별 Location 마스터<br>UNIQUE `(tenant_id, warehouse_id, location_code)`<br>`location_code=''`·`system_at='Y'` 행은 창고별 "미지정" 시스템 행 |
| `tb_warehouse_location_material`(신규) | 품목 보관위치 지정. 한 품목을 여러 Location에 지정할 수 있다<br>부분 UNIQUE `(tenant_id, warehouse_id, material_id) WHERE default_at='Y'`: 품목+창고 기본 위치 1개<br>미지정 행에는 지정 불가(CHECK) |
| 미지정 행 | 모든 창고(사용 여부 무관)에 1행씩 생성한다. 적용 시점 기준 MCP 확인으로 창고는 10개다 |
| `tb_purchase_arrival_dt` | `location_code varchar(50) NOT NULL DEFAULT ''`, CHECK `btrim`, FK `fk_purchase_arrival_dt_location` 추가(2026-12-04 범위 추가). 입고 예정 위치이며, 무검사 자동 입고와 수입검사 후 입고의 초기값이 된다. 기존 75행은 `''`(미지정)이 된다 |
| `tb_purchase_receipt_dt` | `location_code varchar(50) NOT NULL DEFAULT ''`, CHECK `btrim`, FK `fk_purchase_receipt_dt_location` 추가. 기존 54행은 `''`(미지정)이 된다 |
| `tb_stock_ledger`·`tb_stock_onhand`·`tb_stock_monthly` | FK `fk_stock_*_location (tenant_id, warehouse_id, location_code)` → `tb_warehouse_location` 추가. 컬럼은 그대로다 |
| `tb_menu`·`tb_role_menu_permission` | `CO_LOCATION` 메뉴와 권한(`CO_WAREHOUSE` 복제, UPDATE 역할에 DELETE 추가) |
| `tb_common_code_item` | `CHANGE_DOC_TYPE`/`WAREHOUSE_LOCATION`(정렬 170, 상위 `COMMON`) |

## 3. 영향 범위

- 백엔드
  - 신규 `co.master.location` 패키지
  - 창고 등록 시 미지정 행 생성
  - 입고 상세 Location 저장과 재고 반영
  - WMS 정책 해제 제한
- 프론트: Location관리 화면, 위치 선택 도움창, 가입고등록·입고등록 Location 칸
- 데이터
  - 기존 가입고 상세 75행, 입고 상세 54행의 Location은 미지정이 된다.
  - 재고 3단은 MCP 확인 시점에 0행이라 이관할 데이터가 없다.
- 이후 창고 데이터를 직접 INSERT하는 스크립트는 미지정 행을 함께 넣어야 한다. 넣지 않으면 그 창고로 입고할 때 FK 오류가 난다. 화면·API로 등록하는 창고는 서비스가 자동으로 만든다.

## 4. 롤백

- 역순으로 적용한다: 3 → 2 → 1의 각 롤백 스크립트
- 1번 롤백은 Location이 지정된(`<> ''`) 재고 이력이나 가입고·입고 상세가 있으면 중단한다. 롤백하면 Location 값이 사라지기 때문이다.
- 재고 3단의 `location_code` 컬럼은 20261202_003 소유라 남기고 FK만 제거한다.

## 5. MCP 확인 근거 (적용 전, 2026-12-04, 읽기 전용, `s-erp_central_dev`)

- Location 관련 테이블 없음. 테이블 이름 검색 결과는 `tb_warehouse`뿐이다.
- 기존 테이블 제약
  - `tb_warehouse`: PK `(warehouse_id)`, UNIQUE `(tenant_id, warehouse_code)`. `(warehouse_id, tenant_id)` UNIQUE는 없어 테넌트 일치는 서비스가 검증한다.
  - `tb_material_info`: UNIQUE `(material_id, tenant_id)`
  - `tb_stock_*`: `location_code` CHECK `btrim`만 있고 FK는 없다.
- 데이터 건수
  - 창고 10개, 가입고 상세 75행, 입고 상세 54행
  - 가입고·입고 상세와 창고의 테넌트 불일치 0건
  - 가입고·입고 상세에 Location 성격의 컬럼 없음(창고는 `warehouse_id`만 있다)
  - 재고 3단·`tb_material_lot` 0행
- 정책 `WAREHOUSE_MANAGE_LOCATION`: BOOLEAN, 값 `true`, 플랫폼 전용, 테넌트 1개에 1행
- 메뉴 `CO_WAREHOUSE`: 상위 `CO_COMMON`, `sort_order` 60. 역할 권한은 READ·CREATE·UPDATE·EXCEL이고 DELETE는 없다(`tb_permission` DELETE id 4는 있음).
- 공통코드 그룹 `CHANGE_DOC_TYPE`는 이 DB에 없다(20261202_001·010 미적용). 3번 스크립트는 이 DB에서 0행을 넣고 NOTICE를 남긴다.

## 6. 적용 후 MCP 확인 (2026-12-04, 읽기 전용, `s-erp_central_dev`)

| 항목 | 결과 |
|---|---|
| 미지정 행 | 창고 10개에 10행(`location_code=''`, "미지정", `system_at='Y'`, `use_at='Y'`). 누락 0 |
| 사용자 Location·품목 지정 | 0행 |
| 가입고·입고 상세 `location_code` | 둘 다 `varchar(50) NOT NULL DEFAULT ''`. 가입고 75/75행, 입고 54/54행이 `''` |
| FK | `fk_stock_ledger_location`, `fk_stock_onhand_location`, `fk_stock_monthly_location`, `fk_purchase_arrival_dt_location`, `fk_purchase_receipt_dt_location`, `fk_location_material_location`, `fk_location_material_material`, `fk_warehouse_location_tenant`, `fk_warehouse_location_warehouse` |
| CHECK·UNIQUE·인덱스 | 사양대로 존재. 부분 UNIQUE `uq_location_material_default ... WHERE default_at = 'Y'` 확인 |
| 메뉴 | `CO_LOCATION` "Location관리" `/co/master/location`, 상위 `CO_COMMON`, 정렬 61, 창고관리와 같은 모듈 |
| 권한 | 역할 1·3·4·5에 READ·CREATE·UPDATE·DELETE·EXCEL |
| 이력 공통코드 | 0행(`CHANGE_DOC_TYPE` 그룹 없음, 예상대로) |
| 재고 3단 | 0행(변화 없음) |
