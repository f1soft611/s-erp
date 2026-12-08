# 20261205_001 기초재고 스키마 변경 이력

- 일자: 2026-12-05
- 근거
  - [작업지시서](../../directions/20261205/20261205_001_기초재고입력_작업지시서.md)
  - [계획서](../../plan/20261205/20261205_001_기초재고입력_계획서.md)
  - [상세사양서 4·2·11절](../../spec/20261205/20261205_001_기초재고입력_상세사양서.md)
- 상태: **1·2·3번 모두 적용됨**(2026-12-05, `s-erp_central_dev`, [APPLIED.md](../../../db/migrations/APPLIED.md)). 단 3번은 개발 DB에 `CHANGE_DOC_TYPE` 그룹이 없어 0행(건너뜀).

## 1. 파일과 적용 순서

각 스크립트는 `db/migrations/`(적용 절차용, 이름 `20261205_HHMM_*`)와 이 폴더·`backend/DATABASE/20261205/`(날짜별 이력, 이름 `20261205_001_*`)에 같은 내용으로 둔다.

| 순서 | 이력 폴더 파일 | `db/migrations` 파일 | 내용 | 롤백 |
|---|---|---|---|---|
| 1 | `20261205_001_create_stock_opening.sql` | `20261205_1100_create_stock_opening.sql` | 기초재고 헤더·상세 테이블 | `20261205_001_rollback_stock_opening.sql` |
| 2 | `20261205_001_seed_stock_opening_menu.sql` | `20261205_1101_seed_stock_opening_menu.sql` | 메뉴 `MATERIALS_STOCK`(재고관리), `MATERIALS_STOCK_OPENING_CREATE`, `MATERIALS_STOCK_OPENING_STATUS`와 권한(출고 메뉴 권한 복제) | `20261205_001_rollback_stock_opening_menu.sql` |
| 3 | `20261205_001_seed_stock_opening_history_code.sql` | `20261205_1102_seed_stock_opening_history_code.sql` | 공통코드 `CHANGE_DOC_TYPE`에 `STOCK_OPENING`(기초재고) 추가 | `20261205_001_rollback_stock_opening_history_code.sql` |

- 1번은 백엔드 코드보다 **먼저** 적용한다(새 코드가 테이블을 읽는다).
- 2번은 화면 코드를 반영한 뒤 적용한다.
- 선행: 20261202_002(`tb_material_lot`), 20261202_003·004(`tb_stock_*`), 20261204_014(`tb_warehouse_location`)
- 1번을 이미 적용된 DB에서 다시 실행하면 preflight에서 중단한다. 2·3번은 다시 실행해도 안전하다.

## 2. 변경 내용

| 대상 | 변경 |
|---|---|
| `tb_stock_opening_hd`(신규) | 기초재고 헤더. `UNIQUE(tenant_id, opening_no)`, `UNIQUE(stock_opening_id, tenant_id)`, `use_at` Y/N(취소) |
| `tb_stock_opening_dt`(신규) | 기초재고 상세. 헤더 복합 FK(`ON DELETE CASCADE`), 품목·창고·Location·LOT FK, `opening_qty > 0`, `line_no > 0`, `location_code = btrim` |
| `tb_menu`·`tb_role_menu_permission` | 재고관리 그룹과 하위 메뉴 2개. 권한은 `MATERIALS_OUTBOUND_CREATE`(READ·CREATE·UPDATE·DELETE)→등록, `MATERIALS_OUTBOUND_REQUEST_STATUS`(READ·EXCEL)→현황, `MATERIALS_OUTBOUND`(권한 행 없음)→그룹 복제 |
| `tb_common_code_item` | `CHANGE_DOC_TYPE`/`STOCK_OPENING`(정렬 180, 상위 `MATERIALS`). 그룹이 없는 DB에서는 건너뜀(NOTICE) |

기존 테이블의 구조는 바꾸지 않는다.

## 3. 영향 범위

- 신규 테이블 2개와 메뉴 3개뿐이다. 기존 입고·출고·재고 화면과 데이터에는 영향이 없다.
- 백엔드(`materials.stock.opening`)와 프론트(기초재고등록·현황)는 이 테이블에 의존한다. 코드가 먼저 배포되고 테이블이 없으면 해당 화면만 실패한다.

## 4. 롤백

- 테이블: 기초재고 문서나 `STOCK_OPENING` 수불 이력이 있으면 중단한다(재고가 원천 없이 남는 것을 막기 위함). 먼저 문서를 취소(반대분개)하거나 처리 방안을 정한다.
- 메뉴: 사용자 즐겨찾기가 있으면 중단한다.
- 이력 코드: 이 시드의 표식(`history-code-seed:20261205-001`)이 있는 행만 삭제한다.
- 권장 롤백 순서: 3 → 2 → 1(역순).

## 5. MCP 확인 근거 (2026-12-05, `s-erp_central_dev`, 읽기 전용)

- `tb_stock_opening_*` 없음. 참조 대상 UNIQUE: `tb_material_info (material_id, tenant_id)`, `tb_material_lot (tenant_id, lot_id)`, `tb_warehouse_location (tenant_id, warehouse_id, location_code)`.
- `tb_stock_ledger` 제약: `io_type`에 `OPENING` 포함, `io_qty > 0`, 부호 규칙. `tb_stock_ledger`는 `PURCHASE_RECEIPT` 4건이며 `OPENING` 이력 없음.
- 메뉴: `MATERIALS_OUTBOUND`(출고관리, 최상위, 테넌트 1), 출고등록 권한 READ·CREATE·UPDATE·DELETE 각 2건, 출고의뢰별출고현황 READ·EXCEL 각 2건. `tb_user_menu_favorite.menu_id` 컬럼 확인.
- 적용 전 대상 DB가 `s-erp_central_dev`인지는 `scripts/apply-migration.sh`가 확인한다.

## 6. 적용 결과

- 1번 `create_stock_opening`: 적용 완료(2026-12-05 11:29).
- 2번 `seed_stock_opening_menu`: 적용 완료(2026-12-05 12:31). MCP 확인: 메뉴 3개, 권한 등록 8건·현황 4건.
- 3번 `seed_stock_opening_history_code`: 실행 완료(2026-12-05 12:31), `CHANGE_DOC_TYPE` 그룹 부재로 NOTICE 후 0행. 20261202_001·010 적용 후 다시 실행하면 반영된다(재실행 안전).
