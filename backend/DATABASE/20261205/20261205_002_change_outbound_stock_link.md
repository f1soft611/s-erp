# 20261205_002 출고 상세 LOT·Location 연결 스키마 변경 이력

- 일자: 2026-12-05
- 근거: [작업지시서](../../directions/20261205/20261205_002_출고재고연결_작업지시서.md), [계획서](../../plan/20261205/20261205_002_출고재고연결_계획서.md), [상세사양서 2절](../../spec/20261205/20261205_002_출고재고연결_상세사양서.md)
- 상태: **적용됨**(2026-12-05 13:13, `s-erp_central_dev`, [APPLIED.md](../../../db/migrations/APPLIED.md)). MCP 확인: 컬럼 3개·제약 3개 생성.

## 1. 파일

| 이력 폴더 파일 | `db/migrations` 파일 | 내용 | 롤백 |
|---|---|---|---|
| `20261205_002_alter_outbound_stock_link.sql` | `20261205_1200_alter_outbound_stock_link.sql` | `tb_purchase_outbound_dt` LOT·Location 컬럼, 유일 제약 교체 | `20261205_002_rollback_outbound_stock_link.sql` |

## 2. 변경 내용

| 대상 | 변경 |
|---|---|
| `tb_purchase_outbound_dt` | `location_code varchar(50)`, `lot_id bigint`, `lot_no varchar(50)` 추가(NULL 허용) |
| 제약 | `uq_purchase_outbound_dt_request_detail` 삭제 → `uq_purchase_outbound_dt_request_stock (출고, 의뢰 상세, 창고, Location, LOT)`. CHECK 2개(`location_code = btrim`, LOT가 있으면 Location 필수), FK `(tenant_id, lot_id)` → `tb_material_lot` |
| 인덱스 | `idx_purchase_outbound_dt_lot (tenant_id, lot_id)` |

## 3. 영향 범위

- 기존 출고 8행은 신규 컬럼이 NULL(재고 연결 이전)로 남고 동작이 바뀌지 않는다.
- 서비스 코드가 이 컬럼을 사용한다. 코드보다 **먼저** 적용한다.

## 4. 롤백

- LOT·Location이 연결된 행, `PURCHASE_OUTBOUND` 수불 이력, 같은 출고의 같은 의뢰 상세 중복 행이 있으면 중단한다.

## 5. MCP 확인 근거 (2026-12-05, `s-erp_central_dev`, 읽기 전용)

- `tb_purchase_outbound_dt`: LOT·Location 컬럼 없음, `uq_purchase_outbound_dt_request_detail` 존재, 출고 6건·상세 8행.
- `tb_stock_ledger`: `PURCHASE_OUTBOUND` 이력 0건. `location_code`·`lot_no`는 다른 테이블에서 varchar(50).

## 6. 적용 결과

- 적용 완료(2026-12-05 13:13).
