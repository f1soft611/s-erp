# 20261209_002 납품 상세 재고 연계 스키마 변경 이력

- 일자: 2026-12-09
- 근거: [작업지시서](../../directions/20261209/20261209_004_납품등록재고연계_작업지시서.md), [계획서](../../plan/20261209/20261209_004_납품등록재고연계_계획서.md), [상세사양서](../../spec/20261209/20261209_004_납품등록재고연계_상세사양서.md)
- 상태: **적용 완료** (2026-12-09, 중앙 DB `s-erp_central`, 오너가 직접 적용. 읽기 전용 MCP로 컬럼 4개·테이블·제약·`SALES_DELIVERY` 허용값 확인, 기존 납품 상세 24건 모두 `NA`)

## 1. 파일

| 이력 폴더 파일 | `db/migrations` 파일 | 내용 | 롤백 |
|---|---|---|---|
| `20261209_002_alter_sales_delivery_stock_link.sql` | `20261209_1100_sales_delivery_stock_link.sql` | 납품 상세 컬럼·제약, 납품 LOT 상세 테이블, 수불 유형 확장 | `20261209_002_rollback_sales_delivery_stock_link.sql` |

## 2. 변경 내용

| 대상 | 변경 |
|---|---|
| `tb_sales_delivery_dt` | `warehouse_id bigint NULL`(FK `tb_warehouse`), `stock_status varchar(10) NOT NULL DEFAULT 'NA'`(CHECK `NA/APPLIED/PENDING`), `stock_processed_at timestamp NULL`, `stock_processed_by varchar(100) NULL` 추가. 보조 UNIQUE `uq_sales_delivery_dt_stock_ref (상세ID, 헤더ID, tenant_id, warehouse_id)`, 인덱스 `idx_sales_delivery_dt_warehouse` |
| `tb_sales_delivery_lot_dt` (신규) | `sales_delivery_lot_id bigserial PK`, `sales_delivery_detail_id`, `sales_delivery_id`, `tenant_id`, `warehouse_id`, `lot_seq int`, `location_code varchar(50) NOT NULL DEFAULT ''`, `lot_id bigint NOT NULL`, `delivery_qty numeric(19,6) NOT NULL CHECK > 0`, `created_at timestamp`. `UNIQUE (상세ID, lot_seq)`, FK 상세(상세·헤더·tenant·창고), FK `tb_material_lot (tenant_id, lot_id)`, FK `tb_warehouse_location (tenant_id, warehouse_id, location_code)` |
| `tb_stock_ledger` | `ck_stock_ledger_io_type`에 `'SALES_DELIVERY'` 추가. 부호 규칙 `ck_stock_ledger_sign_rule`은 ELSE −1이라 변경 없음 |

`tb_sales_delivery_lot_dt.warehouse_id`는 계획서 컬럼 목록에 없던 추가 컬럼이다. `tb_warehouse_location`의 유일 키가 `(tenant_id, warehouse_id, location_code)`라 복합 FK에 필요하며, 납품 상세 FK에 포함해 상세의 창고와 항상 같게 강제한다.

## 3. 영향 범위

- 기존 납품 상세 행은 `stock_status='NA'`, 나머지 신규 컬럼 NULL로 남아 동작이 바뀌지 않는다.
- 서비스 코드가 신규 컬럼·테이블을 사용한다. 코드보다 **먼저** 적용한다.
- LOT 미관리 품목은 `tb_material_lot`의 공용 고정 LOT 행을 `lot_id`로 쓴다(수불 이력 `lot_id`가 NOT NULL).

## 4. 롤백

- `SALES_DELIVERY` 수불 이력, 납품 LOT 상세 행, 창고·재고 상태가 기록된 납품 상세가 있으면 `RAISE EXCEPTION`으로 중단한다. 없으면 테이블·컬럼·제약을 삭제하고 CHECK를 원래 8개 값으로 복원한다.

## 5. MCP 확인 근거 (2026-12-09, `s-erp_central`, 읽기 전용)

- `current_database()` = `s-erp_central`.
- `tb_sales_delivery_dt`: 신규 컬럼 없음, PK `sales_delivery_detail_id` 단독(복합 UNIQUE 없음).
- `tb_material_lot` UNIQUE `(tenant_id, lot_id)`, `tb_warehouse_location` UNIQUE `(tenant_id, warehouse_id, location_code)` 존재.
- `ck_stock_ledger_io_type` 허용 값 8개(OPENING, PURCHASE_RECEIPT, PURCHASE_OUTBOUND, TRANSFER_IN/OUT, ADJUST_IN/OUT, RETURN_OUT).

## 6. 적용 결과

- 적용 완료. 롤백은 SALES_DELIVERY 수불 이력·배정 행·재고 처리된 상세가 있으면 중단한다.
